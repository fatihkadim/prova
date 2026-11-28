// bench-tts: TTFB + toplam süre (p50/p90) ve dinleme için örnek dosyalar.
// Freya tts-1 / tts-1-hd × 6 ses × etiketli/etiketsiz · ElevenLabs v3 · OpenAI TTS.
// Dinleme notu (1–5, 3 kişi) bench-out/tts/ altındaki dosyalar dinlenerek elle docs/bench-results.md'ye girilir.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { applyFreyaTags, buildElevenLabsText, buildOpenAIInstructions } from "../../lib/tts/freya-tags";
import type { Emotion } from "../../lib/types";
import { ensureOut, fmtMs, p50, p90, REPS, requireEnv, timedFetch, writeSection } from "./common";

const SENTENCES: { emotion: Emotion; text: string }[] = [
  { emotion: "endiseli", text: "Babam nasıl? Lütfen bana açık söyleyin." },
  { emotion: "agliyor", text: "Hayır. Dün akşam konuştuk, iyiydi." },
  { emotion: "ofkeli", text: "Bir dakika! Siz beni dinliyor musunuz?" },
];
const VOICES = ["leyla", "zeynep", "alev", "ali", "alper", "mustafa"];
const MODELS = (process.env.BENCH_FREYA_MODELS ?? "tts-1,tts-1-hd").split(",");
const out = ensureOut("tts");
const rows: (string | number)[][] = [];

async function measure(label: string, call: () => Promise<{ ttfbMs: number; totalMs: number; status: number; bytes: Uint8Array; contentType: string | null }>, ext: string, saveAs?: string) {
  const ttfb: number[] = [];
  const total: number[] = [];
  let errors = 0;
  let ctype = "";
  for (let i = 0; i < REPS; i++) {
    try {
      const r = await call();
      if (r.status >= 400) {
        errors++;
        if (i === 0) console.warn(`  ${label}: HTTP ${r.status} ${new TextDecoder().decode(r.bytes).slice(0, 200)}`);
        continue;
      }
      ttfb.push(r.ttfbMs);
      total.push(r.totalMs);
      ctype = r.contentType ?? "";
      if (i === 0 && saveAs) writeFileSync(path.join(out, `${saveAs}.${ext}`), r.bytes);
    } catch (e) {
      errors++;
      if (i === 0) console.warn(`  ${label}: ${(e as Error).message}`);
    }
  }
  rows.push([label, fmtMs(p50(ttfb)), fmtMs(p90(ttfb)), fmtMs(p50(total)), fmtMs(p90(total)), `${errors}/${REPS}`, ctype]);
  console.log(`  ${label}: TTFB p50 ${fmtMs(p50(ttfb))}`);
}

const freya = (model: string, voice: string, input: string) => () =>
  timedFetch(`${process.env.FREYA_TTS_BASE_URL ?? "https://tts.freyavoice.ai/v1"}/audio/speech`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.FREYA_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ model, voice, input, response_format: "mp3" }),
  });

if (requireEnv("FREYA_API_KEY")) {
  console.log("Freya TTS");
  // Zamanlama: her model için varsayılan ses, etiketli/etiketsiz
  for (const model of MODELS) {
    for (const tagged of [true, false]) {
      const s = SENTENCES[1]!;
      const input = tagged ? applyFreyaTags(s.text, s.emotion) : s.text;
      await measure(`freya ${model} leyla ${tagged ? "etiketli" : "etiketsiz"}`, freya(model, "leyla", input), "mp3");
    }
  }
  // Dinleme örnekleri: 6 ses × 3 cümle × etiketli/etiketsiz (tek seferlik, zamanlama yok)
  for (const model of MODELS) {
    for (const voice of VOICES) {
      for (const [i, s] of SENTENCES.entries()) {
        for (const tagged of [true, false]) {
          const r = await freya(model, voice, tagged ? applyFreyaTags(s.text, s.emotion) : s.text)().catch(() => null);
          if (r && r.status < 400) writeFileSync(path.join(out, `freya_${model}_${voice}_${i + 1}-${s.emotion}_${tagged ? "etiketli" : "etiketsiz"}.mp3`), r.bytes);
        }
      }
    }
  }
  // freya-tts model adı ana sayfada geçiyor; çalışıyor mu? (Ek A madde 2)
  const alt = await freya("freya-tts", "leyla", "Merhaba.")().catch(() => null);
  rows.push(["freya model=freya-tts (tek deneme)", "—", "—", "—", "—", alt && alt.status < 400 ? "çalışıyor" : `HTTP ${alt?.status ?? "hata"}`, alt?.contentType ?? ""]);
}

if (requireEnv("ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID")) {
  console.log("ElevenLabs");
  for (const [i, s] of SENTENCES.entries()) {
    await measure(`elevenlabs v3 ${s.emotion}`, () =>
      timedFetch(`https://api.elevenlabs.io/v1/text-to-speech/${process.env.ELEVENLABS_VOICE_ID}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "content-type": "application/json" },
        body: JSON.stringify({ text: buildElevenLabsText(s.text, s.emotion), model_id: process.env.ELEVENLABS_MODEL ?? "eleven_v3", language_code: "tr" }),
      }), "mp3", `elevenlabs_${i + 1}-${s.emotion}`);
  }
}

if (requireEnv("OPENAI_API_KEY")) {
  console.log("OpenAI TTS");
  for (const [i, s] of SENTENCES.entries()) {
    await measure(`openai ${process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts"} ${s.emotion}`, () =>
      timedFetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ model: process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts", voice: process.env.OPENAI_TTS_VOICE ?? "coral", input: s.text, instructions: buildOpenAIInstructions(s.emotion), response_format: "mp3" }),
      }), "mp3", `openai_${i + 1}-${s.emotion}`);
  }
}

writeSection("bench-tts", ["Yapılandırma", "TTFB p50", "TTFB p90", "Toplam p50", "Toplam p90", "Hata", "Content-Type"], rows, [
  `Tekrar: ${REPS}. Dinleme örnekleri: ${out}/`,
  "Dinleme notu (1–5, 3 kişi) tablosunu elle ekleyin: | Ses | Cümle | Kişi A | Kişi B | Kişi C | Ortalama |",
]);
