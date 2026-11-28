// Sözleşme testleri: her adaptör doğru isteği atıyor ve kayıtlı cevabı doğru ayrıştırıyor mu?
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { ELEVEN, FREYA_STT, FREYA_TTS, OPENAI, server, setEnv, streamToBytes, setupMswServer } from "../msw";
import { freyaTTS } from "@/lib/tts/freya";
import { elevenlabsTTS } from "@/lib/tts/elevenlabs";
import { openaiTTS } from "@/lib/tts/openai";
import { whisperSTT } from "@/lib/stt/postcall/whisper";
import { freyaSTT } from "@/lib/stt/postcall/freya";
import { STTProviderError } from "@/lib/stt/postcall/provider";
import { getLLMProvider } from "@/lib/llm/client";
import whisperFixture from "../fixtures/providers/whisper-verbose.json";
import freyaSttFixture from "../fixtures/providers/freya-stt-verbose.json";

setupMswServer();
let restore: () => void;
beforeEach(() => {
  restore = setEnv({
    FREYA_API_KEY: "freya-test-key", OPENAI_API_KEY: "openai-test-key", ELEVENLABS_API_KEY: "el-test-key", ELEVENLABS_VOICE_ID: "v1",
    FREYA_TTS_MODEL: "tts-1", POSTCALL_STT_MODEL: "whisper-1", LLM_PROVIDER: "openai",
  });
});
afterEach(() => restore());

const audioBlob = () => new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" });

describe("Freya TTS", () => {
  it("OpenAI uyumlu istek: model, voice, etiketli input, mp3, Bearer", async () => {
    let seen: { auth: string | null; body: Record<string, unknown> } | null = null;
    server.use(
      http.post(FREYA_TTS, async ({ request }) => {
        seen = { auth: request.headers.get("authorization"), body: (await request.json()) as Record<string, unknown> };
        return new HttpResponse(new Uint8Array([0xff, 0xfb, 0x90]), { headers: { "content-type": "audio/mpeg" } });
      }),
    );
    const bytes = await streamToBytes(await freyaTTS.synthesize({ text: "Hayır. Olamaz.", emotion: "agliyor", intensity: 0.8, voiceId: "leyla" }));
    expect(bytes.length).toBe(3);
    expect(seen!.auth).toBe("Bearer freya-test-key");
    expect(seen!.body).toMatchObject({ model: "tts-1", voice: "leyla", response_format: "mp3", input: "[breath] Hayır… [pause] Olamaz…" });
  });

  it("400 → TTSProviderError (status 400)", async () => {
    server.use(http.post(FREYA_TTS, () => HttpResponse.json({ error: "bad voice" }, { status: 400 })));
    await expect(freyaTTS.synthesize({ text: "x", emotion: "sakin", intensity: 0 })).rejects.toMatchObject({ provider: "freya", status: 400 });
  });
});

describe("ElevenLabs TTS", () => {
  it("v3 isteği: duygu etiketi başta, xi-api-key", async () => {
    let body: Record<string, unknown> = {};
    let key: string | null = null;
    server.use(
      http.post(ELEVEN, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        key = request.headers.get("xi-api-key");
        return new HttpResponse(new Uint8Array([1]), { headers: { "content-type": "audio/mpeg" } });
      }),
    );
    await elevenlabsTTS.synthesize({ text: "Olamaz.", emotion: "agliyor", intensity: 1 });
    expect(key).toBe("el-test-key");
    expect(body).toMatchObject({ text: "[crying] Olamaz.", model_id: "eleven_v3" });
  });
});

describe("OpenAI TTS", () => {
  it("instructions alanında duygu talimatı, metinde etiket yok", async () => {
    let body: Record<string, unknown> = {};
    server.use(
      http.post(`${OPENAI}/audio/speech`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return new HttpResponse(new Uint8Array([1]));
      }),
    );
    await openaiTTS.synthesize({ text: "[pause] Olamaz.", emotion: "uzgun", intensity: 1 });
    expect(body.input).toBe("Olamaz.");
    expect(String(body.instructions)).toContain("üzgün");
  });
});

describe("whisper-1", () => {
  it("verbose_json + kelime/segment zaman damgası ister ve kelimeleri ayrıştırır", async () => {
    let form: FormData | null = null;
    server.use(
      http.post(`${OPENAI}/audio/transcriptions`, async ({ request }) => {
        form = await request.formData();
        return HttpResponse.json(whisperFixture);
      }),
    );
    const r = await whisperSTT.transcribe(audioBlob(), "tr");
    expect(r.words).toHaveLength(7);
    expect(r.words[0]).toEqual({ word: "Iıı", start: 0.12, end: 0.6 });
    expect(form!.get("response_format")).toBe("verbose_json");
    expect(form!.get("language")).toBe("tr");
    expect(form!.getAll("timestamp_granularities[]")).toEqual(["word", "segment"]);
    expect(String(form!.get("prompt"))).toContain("şey");
  });
});

describe("freya-stt", () => {
  it("verbose_json cevabını ayrıştırır; kelime damgası yok", async () => {
    server.use(http.post(FREYA_STT, () => HttpResponse.json(freyaSttFixture)));
    const r = await freyaSTT.transcribe(audioBlob(), "tr");
    expect(r.text).toContain("üzücü");
    expect(r.words).toEqual([]);
    expect(freyaSTT.supportsWordTimestamps).toBe(false);
  });

  it.each([
    [403, "no_credit"],
    [429, "rate_limited"],
    [400, "bad_request"],
  ] as const)("HTTP %i → %s ve anlamlı Türkçe mesaj", async (status, code) => {
    server.use(http.post(FREYA_STT, () => HttpResponse.json({ error: { message: "x", type: "y", code: "z" } }, { status })));
    const err = await freyaSTT.transcribe(audioBlob(), "tr").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(STTProviderError);
    expect((err as STTProviderError).code).toBe(code);
    expect((err as STTProviderError).userMessage.length).toBeGreaterThan(10);
  });

  it("15 MB üstü dosya istek atılmadan too_large", async () => {
    const big = new Blob([new Uint8Array(15 * 1024 * 1024 + 1)]);
    await expect(freyaSTT.transcribe(big, "tr")).rejects.toMatchObject({ code: "too_large" });
  });
});

describe("LLM (openai)", () => {
  it("json_object yanıt biçimi ve sistem mesajı gönderir", async () => {
    let body: Record<string, unknown> = {};
    server.use(
      http.post(`${OPENAI}/chat/completions`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: "x", object: "chat.completion", created: 0, model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: '{"ok":true}' } }] });
      }),
    );
    const out = await getLLMProvider().complete({ purpose: "character", model: "test-model", system: "SYS", messages: [{ role: "user", content: "merhaba" }] });
    expect(out).toBe('{"ok":true}');
    expect(body.response_format).toEqual({ type: "json_object" });
    expect((body.messages as { role: string }[])[0]!.role).toBe("system");
  });
});
