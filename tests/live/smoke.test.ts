// Live smoke — GERÇEK API'ler (opt-in): npm run test:live. Belirli bir grup: npm run test:live -- -t tts
import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { freyaTTS } from "@/lib/tts/freya";
import { whisperSTT } from "@/lib/stt/postcall/whisper";
import { freyaSTT } from "@/lib/stt/postcall/freya";
import { getLLMProvider } from "@/lib/llm/client";

const live = process.env.LIVE === "1";
const hasFreya = live && !!process.env.FREYA_API_KEY;
const hasOpenAI = live && !!process.env.OPENAI_API_KEY;
const sample = "tests/fixtures/audio/clean-short.wav";

async function timed<T>(fn: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const t0 = performance.now();
  const value = await fn();
  return { value, ms: Math.round(performance.now() - t0) };
}

describe.skipIf(!hasFreya)("tts — Freya", () => {
  it("Türkçe ses döndürür (mp3) ve süreyi raporlar", async () => {
    const { value, ms } = await timed(async () => new Uint8Array(await new Response(await freyaTTS.synthesize({ text: "Merhaba, babamın durumu nasıl?", emotion: "endiseli", intensity: 0.5, voiceId: "leyla" })).arrayBuffer()));
    console.log(`[live] freya tts: ${value.length} bayt, ${ms} ms`);
    expect(value.length).toBeGreaterThan(1000);
  });
});

describe.skipIf(!hasFreya || !existsSync(sample))("stt — freya-stt", () => {
  it("clean-short.wav metnini döndürür", async () => {
    const { value, ms } = await timed(() => freyaSTT.transcribe(new Blob([readFileSync(sample)], { type: "audio/wav" }), "tr"));
    console.log(`[live] freya-stt ${ms} ms: ${value.text}`);
    expect(value.text.length).toBeGreaterThan(5);
  });
});

describe.skipIf(!hasOpenAI || !existsSync(sample))("stt — whisper-1", () => {
  it("kelime zaman damgası döndürür", async () => {
    const { value, ms } = await timed(() => whisperSTT.transcribe(new Blob([readFileSync(sample)], { type: "audio/wav" }), "tr"));
    console.log(`[live] whisper ${ms} ms, ${value.words.length} kelime`);
    expect(value.words.length).toBeGreaterThan(3);
  });
});

describe.skipIf(!hasOpenAI || !process.env.CHARACTER_MODEL)("llm — karakter modeli", () => {
  it("JSON döndürür", async () => {
    const { value, ms } = await timed(() =>
      getLLMProvider().complete({ purpose: "character", model: process.env.CHARACTER_MODEL!, system: 'Yalnızca {"ok":true} JSON döndür.', messages: [{ role: "user", content: "test" }] }),
    );
    console.log(`[live] llm ${ms} ms`);
    expect(JSON.parse(value)).toBeTruthy();
  });
});

it.skipIf(live)("live testleri atlandı: LIVE=1 ve API anahtarları gerekli", () => {
  expect(live).toBe(false);
});
