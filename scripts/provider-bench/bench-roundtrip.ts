// bench-roundtrip: kullanıcı susması → karakterin ilk sesi. Burada ölçülen: karakter LLM + TTS ilk bayt.
// Canlı STT payı bench-live-stt'den eklenir. Hedef: toplam < 2,5 sn (proje.md 4.2).
import { runCharacterTurn } from "../../lib/character";
import { getScenario } from "../../lib/scenarios";
import { applyFreyaTags } from "../../lib/tts/freya-tags";
import { fmtMs, p50, p90, REPS, requireEnv, timedFetch, writeSection } from "./common";

if (requireEnv("OPENAI_API_KEY", "CHARACTER_MODEL", "FREYA_API_KEY")) {
  const scenario = getScenario("zk-kritik-baba")!;
  const llm: number[] = [];
  const tts: number[] = [];
  const total: number[] = [];
  let fallbacks = 0;
  for (let i = 0; i < REPS; i++) {
    const t0 = performance.now();
    const r = await runCharacterTurn({ scenario, history: [], userText: "Size üzücü bir haber vermem gerekiyor, babanızın durumu bu gece kötüleşti.", prevMood: 45 });
    const t1 = performance.now();
    if (r.fallback) fallbacks++;
    const voice = scenario.character!.voice.voiceId;
    const res = await timedFetch(`${process.env.FREYA_TTS_BASE_URL ?? "https://tts.freyavoice.ai/v1"}/audio/speech`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.FREYA_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.FREYA_TTS_MODEL ?? "tts-1", voice, input: applyFreyaTags(r.turn.text, r.turn.emotion), response_format: "mp3" }),
    });
    llm.push(t1 - t0);
    tts.push(res.ttfbMs);
    total.push(t1 - t0 + res.ttfbMs);
  }
  writeSection("bench-roundtrip (LLM + TTS ilk ses)", ["Model", "LLM p50", "LLM p90", "TTS TTFB p50", "TTS TTFB p90", "Toplam p50", "Toplam p90", "Güvenli cevaba düşme"], [
    [process.env.CHARACTER_MODEL!, fmtMs(p50(llm)), fmtMs(p90(llm)), fmtMs(p50(tts)), fmtMs(p90(tts)), fmtMs(p50(total)), fmtMs(p90(total)), `${fallbacks}/${REPS}`],
  ], ["Uçtan uca = bu toplam + bench-live-stt 'bitiş→nihai'. Hedef < 2500 ms. Farklı CHARACTER_MODEL değerleriyle tekrar çalıştırıp karşılaştırın."]);
}
