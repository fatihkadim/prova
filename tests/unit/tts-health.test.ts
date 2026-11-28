// Kredisi/kotası biten TTS sağlayıcısı bir süre atlanır; son sağlayıcı her zaman denenir.
import { afterEach, describe, expect, it, vi } from "vitest";
import { isExhaustedError, resetTtsHealthForTests, synthesizeWithFallback } from "@/lib/tts";
import { TTSProviderError, type TTSName, type TTSProvider } from "@/lib/tts/provider";

afterEach(() => { resetTtsHealthForTests(); vi.useRealTimers(); });

const ok = () => new ReadableStream<Uint8Array>({ start: (c) => { c.enqueue(new Uint8Array([1])); c.close(); } });
function registry(fail: Partial<Record<TTSName, TTSProviderError>>) {
  const calls: TTSName[] = [];
  const mk = (name: TTSName): TTSProvider => ({
    name, contentType: "audio/mpeg", isConfigured: () => true,
    synthesize: async () => { calls.push(name); if (fail[name]) throw fail[name]; return ok(); },
  });
  return { calls, reg: { freya: mk("freya"), elevenlabs: mk("elevenlabs"), openai: mk("openai"), mock: mk("mock") } };
}
const req = { text: "Merhaba", emotion: "sakin" as const, intensity: 0.2 };
const order: TTSName[] = ["freya", "elevenlabs", "openai"];

describe("TTS sağlayıcı sağlığı", () => {
  it("bakiye/kota hatası tanınır; sunucu hatası tanınmaz", () => {
    expect(isExhaustedError(new TTSProviderError("freya", 402, "402 Insufficient credits"))).toBe(true);
    expect(isExhaustedError(new TTSProviderError("elevenlabs", 401, "HTTP 401 quota_exceeded"))).toBe(true);
    expect(isExhaustedError(new TTSProviderError("elevenlabs", 500, "HTTP 500"))).toBe(false);
  });

  it("kredisi biten sağlayıcı sonraki isteklerde denenmez; süre dolunca yeniden denenir", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { calls, reg } = registry({ freya: new TTSProviderError("freya", 402, "Insufficient credits") });
    expect((await synthesizeWithFallback(req, { order, registry: reg })).provider).toBe("elevenlabs");
    expect((await synthesizeWithFallback(req, { order, registry: reg })).provider).toBe("elevenlabs");
    expect(calls).toEqual(["freya", "elevenlabs", "elevenlabs"]); // ikinci istekte freya atlandı
    vi.setSystemTime(Date.now() + 11 * 60_000);
    await synthesizeWithFallback(req, { order, registry: reg });
    expect(calls.slice(-2)).toEqual(["freya", "elevenlabs"]);
  });

  it("geçici sunucu hatası sağlayıcıyı atlatmaz; son sağlayıcı bitmiş olsa da denenir", async () => {
    const { calls, reg } = registry({ freya: new TTSProviderError("freya", 500, "HTTP 500"), openai: new TTSProviderError("openai", 429, "rate") });
    await synthesizeWithFallback(req, { order, registry: reg });
    await synthesizeWithFallback(req, { order, registry: reg });
    expect(calls.filter((c) => c === "freya")).toHaveLength(2);
    const only = await synthesizeWithFallback(req, { order: ["openai"], registry: registry({}).reg }).catch((e) => e);
    expect(only.provider).toBe("openai");
  });
});
