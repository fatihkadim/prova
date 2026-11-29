import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { consentCookie } from "./viewer";
import { http, HttpResponse } from "msw";
import { POST as ttsPOST } from "@/app/api/tts/route";
import { POST as transcribePOST } from "@/app/api/transcribe/route";
import { ELEVEN, FREYA_STT, FREYA_TTS, OPENAI, server, setEnv, setupMswServer } from "../msw";
import whisperFixture from "../fixtures/providers/whisper-verbose.json";

setupMswServer();

// Ses ve yazıya çevirme uçları ücretli: açık rıza vermiş bir cihaz gibi istek atılır (lib/guard.ts paidGate).
let cookie = "";
beforeAll(async () => { cookie = await consentCookie(); });
const ttsReq = (body: unknown) => new Request("http://test/api/tts", { method: "POST", headers: { cookie }, body: JSON.stringify(body) });
const ttsBody = { text: "Babam nasıl?", emotion: "endiseli", intensity: 0.5, scenarioId: "zk-kritik-baba" };

describe("/api/tts", () => {
  let restore: () => void;
  beforeEach(() => {
    restore = setEnv({ TTS_PROVIDER: "freya", FREYA_API_KEY: "f", ELEVENLABS_API_KEY: "e", ELEVENLABS_VOICE_ID: "v", OPENAI_API_KEY: "o" });
  });
  afterEach(() => restore());

  it("mock sağlayıcı sessiz wav döndürür", async () => {
    restore();
    restore = setEnv({ TTS_PROVIDER: "mock" });
    const res = await ttsPOST(ttsReq(ttsBody));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/wav");
    expect(res.headers.get("x-prova-tts-provider")).toBe("mock");
  });

  it("ElevenLabs (karakterin ana sesi) 500 → Freya yedeğine düşer", async () => {
    server.use(
      http.post(ELEVEN, () => new HttpResponse("err", { status: 500 })),
      http.post(FREYA_TTS, () => new HttpResponse(new Uint8Array([1, 2]), { headers: { "content-type": "audio/mpeg" } })),
    );
    const res = await ttsPOST(ttsReq(ttsBody));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-prova-tts-provider")).toBe("freya");
  });

  it("ElevenLabs 500 → Freya 500 → OpenAI'ye düşer", async () => {
    server.use(
      http.post(FREYA_TTS, () => new HttpResponse("err", { status: 500 })),
      http.post(ELEVEN, () => new HttpResponse("err", { status: 500 })),
      http.post(`${OPENAI}/audio/speech`, () => new HttpResponse(new Uint8Array([9]), { headers: { "content-type": "audio/mpeg" } })),
    );
    const res = await ttsPOST(ttsReq(ttsBody));
    expect(res.headers.get("x-prova-tts-provider")).toBe("openai");
  });

  it("hepsi düşerse 503 + anlamlı hata", async () => {
    server.use(
      http.post(FREYA_TTS, () => new HttpResponse("err", { status: 500 })),
      http.post(ELEVEN, () => new HttpResponse("err", { status: 500 })),
      http.post(`${OPENAI}/audio/speech`, () => new HttpResponse("err", { status: 500 })),
    );
    const res = await ttsPOST(ttsReq(ttsBody));
    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: string; tried: string[] };
    expect(body.error).toContain("metin ekranda");
    expect(body.tried).toEqual(["elevenlabs", "freya", "openai"]);
  });

  it("anahtarı olmayan sağlayıcı atlanır", async () => {
    restore();
    restore = setEnv({ TTS_PROVIDER: "freya", FREYA_API_KEY: "", ELEVENLABS_API_KEY: "", OPENAI_API_KEY: "o" });
    server.use(http.post(`${OPENAI}/audio/speech`, () => new HttpResponse(new Uint8Array([9]))));
    const res = await ttsPOST(ttsReq(ttsBody));
    expect(res.headers.get("x-prova-tts-provider")).toBe("openai");
  });

  it("geçersiz duygu → 400", async () => {
    expect((await ttsPOST(ttsReq({ ...ttsBody, emotion: "mutlu" }))).status).toBe(400);
  });
});

describe("/api/transcribe", () => {
  // Tarayıcı gibi: çok parçalı gövde Content-Length ile gönderilir (uç, boyutu bildirilmeyen sesi 411 ile reddeder).
  const multipart = async (f: FormData) => {
    const draft = new Request("http://test", { method: "POST", body: f });
    const buf = await draft.arrayBuffer();
    return new Request("http://test/api/transcribe", {
      method: "POST",
      headers: { cookie, "content-type": draft.headers.get("content-type")!, "content-length": String(buf.byteLength) },
      body: buf,
    });
  };
  const formReq = () => {
    const f = new FormData();
    f.append("file", new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" }), "kayit.webm");
    return multipart(f);
  };

  it("mock: words dizisi dolu", async () => {
    const res = await transcribePOST(await formReq());
    const body = (await res.json()) as { words: unknown[] };
    expect(res.status).toBe(200);
    expect(body.words.length).toBe(42);
  });

  it("freya seçiliyse ve kelime damgası yoksa whisper'a düşer", async () => {
    const restore = setEnv({ POSTCALL_STT_PROVIDER: "freya", FREYA_API_KEY: "f", OPENAI_API_KEY: "o" });
    server.use(
      http.post(FREYA_STT, () => HttpResponse.json({ text: "merhaba" })),
      http.post(`${OPENAI}/audio/transcriptions`, () => HttpResponse.json(whisperFixture)),
    );
    const body = (await (await transcribePOST(await formReq())).json()) as { provider: string; words: unknown[]; notice: string };
    restore();
    expect(body.provider).toBe("whisper");
    expect(body.words).toHaveLength(7);
    expect(body.notice).toContain("whisper");
  });

  it("freya 403 (kredi yok) → whisper'a düşer, kullanıcıya anlamlı mesaj", async () => {
    const restore = setEnv({ POSTCALL_STT_PROVIDER: "freya", FREYA_API_KEY: "f", OPENAI_API_KEY: "o" });
    server.use(
      http.post(FREYA_STT, () => HttpResponse.json({ error: { message: "insufficient credits" } }, { status: 403 })),
      http.post(`${OPENAI}/audio/transcriptions`, () => HttpResponse.json(whisperFixture)),
    );
    const body = (await (await transcribePOST(await formReq())).json()) as { provider: string; notice: string };
    restore();
    expect(body.provider).toBe("whisper");
    expect(body.notice).toContain("kredi");
  });

  it("dosya yoksa 400", async () => {
    const res = await transcribePOST(await multipart(new FormData()));
    expect(res.status).toBe(400);
  });
});
