// bench-postcall-stt: freya-stt vs whisper-1 — WER, kelime zaman damgası var mı, süre (p50/p90).
// bench-fillers: aynı çağrılarla dolgu kelimelerinin korunma oranı (prompt'lu / prompt'suz whisper, gpt-4o-transcribe).
import { countFillersInText } from "../../lib/metrics/fillers";
import { FILLER_PRESERVING_PROMPT } from "../../lib/stt/postcall/provider";
import { fmtMs, fmtPct, listAudio, p50, p90, REPS, requireEnv, timedFetch, wavBlob, wer, writeSection } from "./common";

interface Engine { name: string; enabled: boolean; run(wav: string): Promise<{ text: string; hasWordTs: boolean; ms: number }> }

async function openaiTranscribe(wav: string, model: string, prompt: string | null, verbose: boolean) {
  const form = new FormData();
  form.append("file", wavBlob(wav), "a.wav");
  form.append("model", model);
  form.append("language", "tr");
  if (prompt) form.append("prompt", prompt);
  if (verbose) {
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "word");
  } else form.append("response_format", "json");
  const r = await timedFetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form });
  if (r.status >= 400) throw new Error(`HTTP ${r.status}: ${new TextDecoder().decode(r.bytes).slice(0, 200)}`);
  const body = JSON.parse(new TextDecoder().decode(r.bytes)) as { text: string; words?: unknown[] };
  return { text: body.text, hasWordTs: !!body.words?.length, ms: r.totalMs };
}

const hasOpenAI = requireEnv("OPENAI_API_KEY");
const hasFreya = requireEnv("FREYA_API_KEY");

const ENGINES: Engine[] = [
  {
    name: "freya-stt", enabled: hasFreya,
    async run(wav) {
      const form = new FormData();
      form.append("file", wavBlob(wav), "a.wav");
      form.append("model", process.env.FREYA_STT_MODEL ?? "freya-stt");
      form.append("response_format", "verbose_json");
      const r = await timedFetch(`${process.env.FREYA_STT_BASE_URL ?? "https://stt.freyavoice.ai/v1"}/audio/transcriptions`, { method: "POST", headers: { Authorization: `Bearer ${process.env.FREYA_API_KEY}` }, body: form });
      if (r.status >= 400) throw new Error(`HTTP ${r.status}: ${new TextDecoder().decode(r.bytes).slice(0, 200)}`);
      const body = JSON.parse(new TextDecoder().decode(r.bytes)) as { text: string };
      return { text: body.text, hasWordTs: false, ms: r.totalMs };
    },
  },
  { name: "whisper-1 (prompt'lu)", enabled: hasOpenAI, run: (wav) => openaiTranscribe(wav, "whisper-1", FILLER_PRESERVING_PROMPT, true) },
  { name: "whisper-1 (prompt'suz)", enabled: hasOpenAI, run: (wav) => openaiTranscribe(wav, "whisper-1", null, true) },
  { name: "gpt-4o-transcribe (prompt'lu)", enabled: hasOpenAI, run: (wav) => openaiTranscribe(wav, process.env.REALTIME_TRANSCRIBE_MODEL ?? "gpt-4o-transcribe", FILLER_PRESERVING_PROMPT, false) },
];

const cases = listAudio();
if (!cases.length) console.warn("tests/fixtures/audio/ altında .wav + .txt yok — önce Ek B'deki ses setini kaydedin.");

const werRows: (string | number)[][] = [];
const fillerRows: (string | number)[][] = [];
for (const eng of ENGINES.filter((e) => e.enabled)) {
  const wers: number[] = [];
  const times: number[] = [];
  let wordTs = false;
  let truthFillers = 0;
  let keptFillers = 0;
  let errors = 0;
  for (const c of cases) {
    // WER/dolgu için bir kez; süre ölçümü için clean-short üzerinde REPS tekrar
    try {
      const r = await eng.run(c.wavPath);
      wers.push(wer(c.truth, r.text));
      wordTs ||= r.hasWordTs;
      if (c.base === "fillers-heavy" || c.base === "noisy") {
        const t = countFillersInText(c.truth).total;
        truthFillers += t;
        keptFillers += Math.min(t, countFillersInText(r.text).total);
      }
    } catch (e) {
      errors++;
      console.warn(`  ${eng.name} ${c.name}: ${(e as Error).message}`);
    }
  }
  const timingCase = cases.find((c) => c.base === "clean-short");
  if (timingCase) {
    for (let i = 0; i < REPS; i++) {
      try {
        times.push((await eng.run(timingCase.wavPath)).ms);
      } catch {
        errors++;
      }
    }
  }
  werRows.push([eng.name, fmtPct(p50(wers)), fmtPct(p90(wers)), wordTs ? "var" : "yok", fmtMs(p50(times)), fmtMs(p90(times)), errors]);
  fillerRows.push([eng.name, truthFillers, keptFillers, truthFillers ? fmtPct(keptFillers / truthFillers) : "—"]);
}

writeSection("bench-postcall-stt", ["Motor", "WER p50", "WER p90", "Kelime damgası", "Süre p50 (clean-short)", "Süre p90", "Hata"], werRows, [
  `${cases.length} kayıt. Karar → POSTCALL_STT_PROVIDER (zaman damgası için whisper-1 kesin).`,
]);
writeSection("bench-fillers (dosya STT)", ["Motor", "Doğru transkriptteki dolgu", "Korunan", "Korunma oranı"], fillerRows, [
  "fillers-heavy_* ve noisy_* kayıtları. Freya WS sonucu bench-live-stt'de. Karar → FILLER_SOURCE.",
]);
