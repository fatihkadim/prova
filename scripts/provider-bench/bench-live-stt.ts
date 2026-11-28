// bench-live-stt: konuşma bitişinden NİHAİ transkripte kadar geçen süre (p50/p90) + WER.
// Freya WS (LocalAgreement + FREYA_TURN_SETTLE_MS) vs OpenAI Realtime transkripsiyon (WebSocket).
// Ses gerçek zamanlı hızda (200 ms parçalar) gönderilir; "konuşma bitişi" = son ses parçasının gönderildiği an.
// NOT: OpenAI Realtime olay adları/oturum şekli güncel dokümana göre doğrulanmalı (Açık kararlar).
import { readFileSync } from "node:fs";
import WebSocket from "ws";
import { decodeWav } from "../../lib/audio/wav";
import { downsample, floatTo16BitPCM } from "../../lib/audio/pcm16";
import { countFillersInText } from "../../lib/metrics/fillers";
import { FILLER_PRESERVING_PROMPT } from "../../lib/stt/postcall/provider";
import { appendWithOverlap } from "../../lib/stt/live/freya-turn";
import { fmtMs, fmtPct, listAudio, p50, p90, REPS, requireEnv, wer, writeSection } from "./common";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const SETTLE = Number(process.env.FREYA_TURN_SETTLE_MS ?? 700);

function pcmChunks(wavPath: string, rate: number, chunkMs = 200): Buffer[] {
  const { samples, sampleRate } = decodeWav(new Uint8Array(readFileSync(wavPath)));
  let s = samples;
  if (rate < sampleRate) s = downsample(samples, sampleRate, rate);
  else if (rate > sampleRate) {
    // doğrusal yukarı örnekleme (Realtime 24 kHz ister)
    const ratio = rate / sampleRate;
    s = new Float32Array(Math.floor(samples.length * ratio));
    for (let i = 0; i < s.length; i++) {
      const x = i / ratio;
      const i0 = Math.floor(x);
      const i1 = Math.min(samples.length - 1, i0 + 1);
      s[i] = samples[i0]! + (samples[i1]! - samples[i0]!) * (x - i0);
    }
  }
  const per = Math.round((rate * chunkMs) / 1000);
  const out: Buffer[] = [];
  for (let i = 0; i < s.length; i += per) out.push(Buffer.from(floatTo16BitPCM(s.subarray(i, i + per))));
  return out;
}

async function freyaRun(wavPath: string): Promise<{ latencyMs: number; text: string }> {
  const ws = new WebSocket(process.env.FREYA_STT_WS_URL ?? "wss://stt.freyavoice.ai/v1/audio/stream", { headers: { Authorization: `Bearer ${process.env.FREYA_API_KEY}` } });
  await new Promise<void>((res, rej) => { ws.once("open", () => res()); ws.once("error", rej); });
  let finals = "";
  let lastFinalAt = 0;
  let result: string | null = null;
  ws.on("message", (d) => {
    const m = JSON.parse(d.toString()) as { type: string; text?: string; message?: string };
    if (m.type === "final") { finals = appendWithOverlap(finals, m.text ?? ""); lastFinalAt = performance.now(); }
    if (m.type === "result") result = m.text ?? "";
    if (m.type === "error") console.warn("  freya ws error:", m.message);
  });
  ws.send(JSON.stringify({ type: "config", sample_rate: 16000 }));
  for (const c of pcmChunks(wavPath, 16000)) { ws.send(c); await sleep(200); }
  const speechEnd = performance.now();
  // Uygulamadaki davranış: speech_end + SETTLE sonra tur kapanır. Ölçüm: son final'in geldiği an (ve settle eklenmiş hali).
  await sleep(Math.max(SETTLE, 1500));
  ws.send(JSON.stringify({ type: "eof" }));
  const t0 = performance.now();
  while (result === null && performance.now() - t0 < 5000) await sleep(20);
  ws.close();
  const finalLatency = Math.max(0, lastFinalAt - speechEnd);
  return { latencyMs: Math.max(finalLatency, SETTLE), text: result ?? finals };
}

async function realtimeRun(wavPath: string): Promise<{ latencyMs: number; text: string }> {
  const ws = new WebSocket("wss://api.openai.com/v1/realtime?intent=transcription", { headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` } });
  await new Promise<void>((res, rej) => { ws.once("open", () => res()); ws.once("error", rej); });
  let text = "";
  let completedAt = 0;
  ws.on("message", (d) => {
    const m = JSON.parse(d.toString()) as { type: string; transcript?: string; error?: { message: string } };
    if (m.type === "conversation.item.input_audio_transcription.completed") { text += (text ? " " : "") + (m.transcript ?? ""); completedAt = performance.now(); }
    if (m.type === "error") console.warn("  realtime error:", m.error?.message);
  });
  ws.send(JSON.stringify({
    type: "session.update",
    session: {
      type: "transcription",
      audio: { input: { format: { type: "audio/pcm", rate: 24000 }, transcription: { model: process.env.REALTIME_TRANSCRIBE_MODEL ?? "gpt-4o-transcribe", language: "tr", prompt: FILLER_PRESERVING_PROMPT }, turn_detection: { type: "server_vad", silence_duration_ms: 600 } } },
    },
  }));
  for (const c of pcmChunks(wavPath, 24000)) { ws.send(JSON.stringify({ type: "input_audio_buffer.append", audio: c.toString("base64") })); await sleep(200); }
  // VAD'ın konuşma sonunu algılaması için sessizlik gönder
  const silence = Buffer.alloc(24000 * 2 * 0.2);
  const speechEnd = performance.now();
  for (let i = 0; i < 10; i++) { ws.send(JSON.stringify({ type: "input_audio_buffer.append", audio: silence.toString("base64") })); await sleep(200); }
  const t0 = performance.now();
  while (completedAt < speechEnd && performance.now() - t0 < 6000) await sleep(20);
  ws.close();
  return { latencyMs: completedAt ? completedAt - speechEnd : NaN, text };
}

const cases = listAudio((b) => ["clean-short", "fillers-heavy", "zk-demo"].includes(b));
if (!cases.length) console.warn("Ses seti yok — Ek B.");
const rows: (string | number)[][] = [];
const engines = [
  { name: "Freya WS", enabled: requireEnv("FREYA_API_KEY"), run: freyaRun },
  { name: "OpenAI Realtime", enabled: requireEnv("OPENAI_API_KEY"), run: realtimeRun },
];
for (const e of engines.filter((x) => x.enabled)) {
  const lat: number[] = [];
  const wers: number[] = [];
  let tf = 0, kf = 0, errors = 0;
  const reps = Math.max(1, Math.ceil(REPS / Math.max(1, cases.length)));
  for (let k = 0; k < reps; k++) {
    for (const c of cases) {
      try {
        const r = await e.run(c.wavPath);
        lat.push(r.latencyMs);
        wers.push(wer(c.truth, r.text));
        if (c.base === "fillers-heavy") { const t = countFillersInText(c.truth).total; tf += t; kf += Math.min(t, countFillersInText(r.text).total); }
      } catch (err) { errors++; console.warn(`  ${e.name} ${c.name}: ${(err as Error).message}`); }
    }
  }
  rows.push([e.name, fmtMs(p50(lat)), fmtMs(p90(lat)), fmtPct(p50(wers)), tf ? fmtPct(kf / tf) : "—", lat.length, errors]);
}
writeSection("bench-live-stt", ["Sağlayıcı", "Bitiş→nihai p50", "p90", "WER p50", "Dolgu korunma", "Ölçüm", "Hata"], rows, [
  `Freya: tur kapanışı = max(son final gecikmesi, FREYA_TURN_SETTLE_MS=${SETTLE}). Realtime: server VAD 600 ms dahil.`,
  "Karar → LIVE_STT_PROVIDER.",
]);
