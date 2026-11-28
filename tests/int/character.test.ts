import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { consentCookie } from "./viewer";
import { POST } from "@/app/api/character/route";
import { setLLMProviderForTests, type LLMProvider } from "@/lib/llm/client";
import { TIMEOUTS } from "@/lib/config";
import type { CharacterTurn } from "@/lib/types";

// Karakter ucu ücretli: açık rıza vermiş bir cihaz gibi istek atılır (lib/guard.ts paidGate).
let cookie = "";
beforeAll(async () => { cookie = await consentCookie(); });
const req = (body: unknown) => new Request("http://test/api/character", { method: "POST", headers: { cookie }, body: JSON.stringify(body) });
const baseBody = { scenarioId: "zk-kritik-baba", history: [], userText: "Merhaba, ben hemşire Ayşe.", prevMood: 45 };

function scripted(outputs: (string | "hang")[]): LLMProvider & { calls: number } {
  const p = {
    name: "scripted",
    calls: 0,
    complete(_req: unknown, signal?: AbortSignal) {
      const out = outputs[Math.min(p.calls++, outputs.length - 1)]!;
      if (out === "hang") {
        return new Promise<string>((_, reject) => signal?.addEventListener("abort", () => reject(new Error("aborted"))));
      }
      return Promise.resolve(out);
    },
  };
  return p;
}

const good = JSON.stringify({ emotion: "endiseli", intensity: 0.5, mood: 50, clip: null, text: "Babam nasıl?", end: false });

afterEach(() => {
  setLLMProviderForTests(null);

});

describe("/api/character", () => {
  it("geçerli tur (mock LLM)", async () => {
    const res = await POST(req(baseBody));
    expect(res.status).toBe(200);
    const turn = (await res.json()) as CharacterTurn;
    expect(turn.text.length).toBeGreaterThan(0);
    expect(turn.mood).toBeGreaterThanOrEqual(0);
  });

  it("mock karakter jargonda öfkelenir ve mood düşer", async () => {
    const turn = (await (await POST(req({ ...baseBody, userText: "Babanızı entübe ettik." }))).json()) as CharacterTurn;
    expect(turn.mood).toBeLessThan(45);
  });

  it("bozuk JSON → 1 yeniden deneme → başarılı", async () => {
    const p = scripted(["bu json değil", good]);
    setLLMProviderForTests(p);
    const res = await POST(req(baseBody));
    expect(p.calls).toBe(2);
    expect(res.headers.get("x-prova-fallback")).toBe("0");
    expect(((await res.json()) as CharacterTurn).text).toBe("Babam nasıl?");
  });

  it("eksik alanlı JSON (yalnızca emotion+text) → geri dönüşe düşmez, eksikler önceki turdan dolar", async () => {
    setLLMProviderForTests(scripted([JSON.stringify({ emotion: "sakin", text: "Paylaşımınız için teşekkür ederim.", end: true })]));
    const res = await POST(req({ ...baseBody, scenarioId: "sahne-tanit" }));
    const turn = (await res.json()) as CharacterTurn;
    expect(res.headers.get("x-prova-fallback")).toBe("0");
    expect(turn.text).toBe("Paylaşımınız için teşekkür ederim.");
    expect(turn.mood).toBe(45);
    expect(turn.end).toBe(true);
  });

  it("listede olmayan duygu (ör. \"sıkılmış\") → cevap atılmaz, önceki duygu korunur", async () => {
    setLLMProviderForTests(scripted([JSON.stringify({ emotion: "sıkılmış", intensity: 0.5, mood: 30, clip: null, text: "Bizim sorunumuzu biliyor musunuz?", end: false })]));
    const res = await POST(req({ ...baseBody, scenarioId: "satis-b2b-yazilim", prevMood: 40 }));
    const turn = (await res.json()) as CharacterTurn;
    expect(res.headers.get("x-prova-fallback")).toBe("0");
    expect(turn.text).toBe("Bizim sorunumuzu biliyor musunuz?");
    expect(turn.emotion).toBe("endiseli"); // Selin'in başlangıç duygusu
  });

  it("text yoksa yine geçersiz sayılır", async () => {
    setLLMProviderForTests(scripted([JSON.stringify({ emotion: "sakin" })]));
    const res = await POST(req(baseBody));
    expect(res.headers.get("x-prova-fallback")).toBe("invalid_json");
  });

  it("iki kez bozuk JSON → güvenli cevap, önceki duygu korunur", async () => {
    setLLMProviderForTests(scripted(["{", "{"]));
    const res = await POST(req(baseBody));
    const turn = (await res.json()) as CharacterTurn;
    expect(turn.text).toBe("Anlamadım, tekrar eder misiniz?");
    expect(turn.emotion).toBe("endiseli");
    expect(res.headers.get("x-prova-fallback")).toBe("invalid_json");
  });

  it("LLM zaman aşımı → güvenli cevap (varsayılan 6 sn; testte 150 ms)", async () => {
    expect(TIMEOUTS.characterMs).toBe(6000);
    process.env.CHARACTER_TIMEOUT_MS = "150";
    const p = scripted(["hang"]);
    setLLMProviderForTests(p);
    const t0 = Date.now();
    const res = await POST(req(baseBody));
    delete process.env.CHARACTER_TIMEOUT_MS;
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(p.calls).toBe(1); // zaman aşımında tekrar denenmez
    expect(res.headers.get("x-prova-fallback")).toBe("timeout");
    expect(((await res.json()) as CharacterTurn).text).toBe("Anlamadım, tekrar eder misiniz?");
  });

  it("rolden çıkma ifadesi → cevap yeniden üretilir", async () => {
    const roleBreak = JSON.stringify({ emotion: "sakin", intensity: 0, mood: 50, clip: null, text: "Ben bir yapay zekâ modeliyim.", end: false });
    const p = scripted([roleBreak, good]);
    setLLMProviderForTests(p);
    const turn = (await (await POST(req(baseBody))).json()) as CharacterTurn;
    expect(p.calls).toBe(2);
    expect(turn.text).toBe("Babam nasıl?");
  });

  it("mood değişimi ±25 ile sınırlanır", async () => {
    setLLMProviderForTests(scripted([JSON.stringify({ emotion: "agliyor", intensity: 1, mood: 0, clip: "sob", text: "Hayır…", end: false })]));
    const turn = (await (await POST(req(baseBody))).json()) as CharacterTurn;
    expect(turn.mood).toBe(20);
  });

  it("Sahne modunda duygu hep sakin, klip hep null", async () => {
    setLLMProviderForTests(scripted([JSON.stringify({ emotion: "ofkeli", intensity: 1, mood: 70, clip: "angry_exhale", text: "Peki sonuç?", end: false })]));
    const turn = (await (await POST(req({ ...baseBody, scenarioId: "sahne-star" }))).json()) as CharacterTurn;
    expect(turn.emotion).toBe("sakin");
    expect(turn.clip).toBeNull();
  });

  it("geçersiz istek → 400, bilinmeyen senaryo → 404", async () => {
    expect((await POST(req({ foo: 1 }))).status).toBe(400);
    expect((await POST(req({ ...baseBody, scenarioId: "yok" }))).status).toBe(404);
  });
});
