// Güvenlik: API anahtarları yanıtta ve tarayıcıya giden hiçbir yerde görünmemeli (proje.md 18.2).
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { POST as tokenPOST } from "@/app/api/realtime-token/route";
import { OPENAI, server, setEnv, setupMswServer } from "../msw";
import { consentCookie } from "./viewer";

setupMswServer();

describe("/api/realtime-token", () => {
  let restore: () => void = () => {};
  let me = "";
  beforeAll(async () => { me = await consentCookie(); });
  const token = (cookie = me) => tokenPOST(new Request("http://test/api/realtime-token", { method: "POST", headers: { cookie }, body: "{}" }));
  afterEach(() => restore());

  it("ephemeral anahtar döner, asıl anahtar yanıtta yok, transkripsiyon ayarları doğru", async () => {
    restore = setEnv({ LIVE_STT_PROVIDER: "openai-realtime", OPENAI_API_KEY: "sk-GERCEK-ANAHTAR-123" });
    let sent: { session: { type: string; audio: { input: { transcription: { language: string }; turn_detection: { silence_duration_ms: number } } } } } | null = null;
    let auth: string | null = null;
    server.use(
      http.post(`${OPENAI}/realtime/client_secrets`, async ({ request }) => {
        auth = request.headers.get("authorization");
        sent = (await request.json()) as typeof sent;
        return HttpResponse.json({ value: "ek_gecici", expires_at: 1234, session: {} });
      }),
    );
    const res = await token();
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(JSON.parse(text)).toEqual({ clientSecret: "ek_gecici", expiresAt: 1234 });
    expect(text).not.toContain("sk-GERCEK-ANAHTAR-123");
    expect(auth).toBe("Bearer sk-GERCEK-ANAHTAR-123");
    expect(sent!.session.type).toBe("transcription");
    expect(sent!.session.audio.input.transcription.language).toBe("tr");
    expect(sent!.session.audio.input.turn_detection.silence_duration_ms).toBe(1000);
  });

  it("sağlayıcı hatasında anahtar sızmaz", async () => {
    restore = setEnv({ LIVE_STT_PROVIDER: "openai-realtime", OPENAI_API_KEY: "sk-GERCEK-ANAHTAR-123" });
    server.use(http.post(`${OPENAI}/realtime/client_secrets`, () => HttpResponse.json({ error: "sk-GERCEK-ANAHTAR-123 geçersiz" }, { status: 401 })));
    const res = await token();
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain("sk-GERCEK");
  });
});

