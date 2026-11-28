import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { POST as evaluatePOST } from "@/app/api/evaluate/route";
import { DELETE, GET, PATCH, POST } from "@/app/api/sessions/route";
import { setLLMProviderForTests } from "@/lib/llm/client";
import type { Evaluation, Session } from "@/lib/types";
import { consentCookie, INSTRUCTOR_COOKIE } from "./viewer";
import { sealEvaluation } from "@/lib/privacy/seal";
import { maskLines } from "@/lib/privacy/mask";

afterEach(() => setLLMProviderForTests(null));

const dialogue = [
  { speaker: "user", text: "Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı?", t: 1000 },
  { speaker: "character", text: "Babam nasıl?", t: 5000, emotion: "endiseli" },
  { speaker: "user", text: "Bunu duymak çok zor, biliyorum.", t: 9000 },
];
const metrics = { measured: false, speakingTimeSec: 0, wpm: 0, longPauses: { count: 0, items: [] }, fillers: { total: 0, perMin: 0, byWord: {}, at: [] }, moodCurve: [] };
// Değerlendirme ucu ücretli: açık rıza vermiş bir cihaz gibi istek atılır (lib/guard.ts paidGate).
let evalCookie = "";
beforeAll(async () => { evalCookie = await consentCookie(); });
const evalReq = (body: unknown) => new Request("http://test/api/evaluate", { method: "POST", headers: { cookie: evalCookie }, body: JSON.stringify(body) });

describe("/api/evaluate", () => {
  it("mock değerlendirici gerçek alıntılarla 6 adım döndürür; kanıtlar doğrulanmış", async () => {
    const res = await evaluatePOST(evalReq({ scenarioId: "zk-kritik-baba", dialogue, metrics }));
    const ev = (await res.json()) as Evaluation;
    expect(ev.spikes).toHaveLength(6);
    const s1 = ev.spikes!.find((s) => s.key === "S1")!;
    expect(s1.status).toBe("yapildi");
    expect(s1.evidence[0]!.evidenceFound).toBe(true);
  });

  it("uydurma alıntılı LLM cevabı → ilgili madde kanıtsız işaretlenir", async () => {
    const fabricated = {
      framework: "SPIKES",
      spikes: [
        { key: "S1", label: "Ortam", status: "yapildi", evidence: [{ quote: "Merhaba, ben Ayşe, babanızın hemşiresiyim." }], comment: "" },
        { key: "P", label: "Algı", status: "yapildi", evidence: [{ quote: "Size doktor ne anlattı, merak ediyorum." }], comment: "" },
      ],
      strengths: [], suggestions: [], summary: "ok",
    };
    setLLMProviderForTests({ name: "fake", complete: async () => JSON.stringify(fabricated) });
    const ev = (await (await evaluatePOST(evalReq({ scenarioId: "zk-kritik-baba", dialogue, metrics }))).json()) as Evaluation;
    expect(ev.spikes![0]!.evidence[0]!.evidenceFound).toBe(true);
    expect(ev.spikes![1]!.evidence[0]!.evidenceFound).toBe(false);
  });

  it("iki kez bozuk JSON → 502", async () => {
    setLLMProviderForTests({ name: "fake", complete: async () => "bozuk" });
    expect((await evaluatePOST(evalReq({ scenarioId: "zk-kritik-baba", dialogue, metrics }))).status).toBe(502);
  });
});

describe("/api/sessions", () => {
  const sessionBody = { scenarioId: "zk-kritik-baba", inputMode: "text", dialogue, metrics, evaluation: { framework: "SPIKES", strengths: [], suggestions: [], summary: "" } };
  let me = "";
  beforeAll(async () => {
    me = await consentCookie();
  });
  const req = (url: string, init: RequestInit & { cookie?: string } = {}) =>
    new Request(url, { ...init, headers: init.cookie ? { cookie: init.cookie } : {} });
  // Gerçek akışta mührü /api/evaluate verir; burada sunucuyla aynı şekilde (maskeli konuşma üzerinden) hesaplanır.
  const withSeal = (body: Record<string, unknown>) => ({
    ...body,
    seal: sealEvaluation(String(body.scenarioId), maskLines(body.dialogue as { text: string }[]), body.evaluation),
  });
  const create = async (body: Record<string, unknown> = sessionBody, cookie = me) =>
    (await (await POST(req("http://test", { method: "POST", body: JSON.stringify(withSeal(body)), cookie }))).json()) as Session;

  it("POST kaydeder, GET ?id= okur, GET liste döndürür (sahibi)", async () => {
    const created = await create();
    expect(created.id).toMatch(/^[0-9]{8}-/);
    expect(created.mode).toBe("zor-konusma");
    const got = (await (await GET(req(`http://test/api/sessions?id=${created.id}`, { cookie: me }))).json()) as Session;
    expect(got.dialogue).toHaveLength(3);
    const list = (await (await GET(req("http://test/api/sessions", { cookie: me }))).json()) as { id: string }[];
    expect(list.some((s) => s.id === created.id)).toBe(true);
  });

  it("rıza yoksa kayıt yapılmaz (403)", async () => {
    expect((await POST(req("http://test", { method: "POST", body: JSON.stringify(sessionBody) }))).status).toBe(403);
  });

  it("başka cihaz karneyi göremez, listesinde de çıkmaz; eğitmen görür", async () => {
    const created = await create();
    const other = await consentCookie();
    expect((await GET(req(`http://test/api/sessions?id=${created.id}`, { cookie: other }))).status).toBe(404);
    expect((await GET(req(`http://test/api/sessions?id=${created.id}`))).status).toBe(404);
    const otherList = (await (await GET(req("http://test/api/sessions", { cookie: other }))).json()) as { id: string }[];
    expect(otherList.some((s) => s.id === created.id)).toBe(false);
    expect((await GET(req(`http://test/api/sessions?id=${created.id}`, { cookie: INSTRUCTOR_COOKIE }))).status).toBe(200);
  });

  it("PATCH yalnızca eğitmen: onayı yazar, kullanıcı onaylayamaz", async () => {
    const created = await create();
    const body = JSON.stringify({ id: created.id, instructor: { approved: true, note: "İyi iş" } });
    expect((await PATCH(req("http://test", { method: "PATCH", body, cookie: me }))).status).toBe(403);
    const res = await PATCH(req("http://test", { method: "PATCH", body, cookie: INSTRUCTOR_COOKIE }));
    const updated = (await res.json()) as Session;
    expect(updated.instructor).toMatchObject({ approved: true, note: "İyi iş", by: "Test Hoca" });
  });

  it("DELETE: sahibi siler, başkası silemez", async () => {
    const created = await create();
    const other = await consentCookie();
    expect((await DELETE(req(`http://test/api/sessions?id=${created.id}`, { method: "DELETE", cookie: other }))).status).toBe(404);
    expect((await DELETE(req(`http://test/api/sessions?id=${created.id}`, { method: "DELETE", cookie: me }))).status).toBe(200);
    expect((await GET(req(`http://test/api/sessions?id=${created.id}`, { cookie: me }))).status).toBe(404);
  });

  it("TC kimlik ve telefon kaydedilmeden maskelenir", async () => {
    const created = await create({ ...sessionBody, dialogue: [{ speaker: "user", text: "Hastanın kimlik no 10000000146, telefonu 0532 123 45 67.", t: 0 }] });
    const got = (await (await GET(req(`http://test/api/sessions?id=${created.id}`, { cookie: me }))).json()) as Session;
    expect(got.dialogue[0]?.text).toBe("Hastanın kimlik no [TC KİMLİK], telefonu [TELEFON].");
  });

  it("yol geçişi (path traversal) reddedilir", async () => {
    expect((await GET(req("http://test/api/sessions?id=../../etc/passwd", { cookie: INSTRUCTOR_COOKIE }))).status).toBe(404);
    const created = await create({ ...sessionBody, id: "../kotu" });
    expect(created.id).not.toContain("..");
  });

  it("geçersiz gövde → 400", async () => {
    expect((await POST(req("http://test", { method: "POST", body: "{}", cookie: me }))).status).toBe(400);
  });
});
