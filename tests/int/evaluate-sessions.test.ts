import { afterEach, describe, expect, it } from "vitest";
import { POST as evaluatePOST } from "@/app/api/evaluate/route";
import { GET, PATCH, POST } from "@/app/api/sessions/route";
import { setLLMProviderForTests } from "@/lib/llm/client";
import type { Evaluation, Session } from "@/lib/types";

afterEach(() => setLLMProviderForTests(null));

const dialogue = [
  { speaker: "user", text: "Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı?", t: 1000 },
  { speaker: "character", text: "Babam nasıl?", t: 5000, emotion: "endiseli" },
  { speaker: "user", text: "Bunu duymak çok zor, biliyorum.", t: 9000 },
];
const metrics = { measured: false, speakingTimeSec: 0, wpm: 0, longPauses: { count: 0, items: [] }, fillers: { total: 0, perMin: 0, byWord: {}, at: [] }, moodCurve: [] };
const evalReq = (body: unknown) => new Request("http://test/api/evaluate", { method: "POST", body: JSON.stringify(body) });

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

  it("POST kaydeder, GET ?id= okur, GET liste döndürür", async () => {
    const created = (await (await POST(new Request("http://test", { method: "POST", body: JSON.stringify(sessionBody) }))).json()) as Session;
    expect(created.id).toMatch(/^[0-9]{8}-/);
    expect(created.mode).toBe("zor-konusma");
    const got = (await (await GET(new Request(`http://test/api/sessions?id=${created.id}`))).json()) as Session;
    expect(got.dialogue).toHaveLength(3);
    const list = (await (await GET(new Request("http://test/api/sessions"))).json()) as { id: string }[];
    expect(list.some((s) => s.id === created.id)).toBe(true);
  });

  it("PATCH eğitmen onayını yazar", async () => {
    const created = (await (await POST(new Request("http://test", { method: "POST", body: JSON.stringify(sessionBody) }))).json()) as Session;
    const res = await PATCH(new Request("http://test", { method: "PATCH", body: JSON.stringify({ id: created.id, instructor: { approved: true, note: "İyi iş" } }) }));
    const updated = (await res.json()) as Session;
    expect(updated.instructor).toMatchObject({ approved: true, note: "İyi iş" });
  });

  it("yol geçişi (path traversal) reddedilir", async () => {
    expect((await GET(new Request("http://test/api/sessions?id=../../etc/passwd"))).status).toBe(404);
    const created = (await (await POST(new Request("http://test", { method: "POST", body: JSON.stringify({ ...sessionBody, id: "../kotu" }) }))).json()) as Session;
    expect(created.id).not.toContain("..");
  });

  it("geçersiz gövde → 400", async () => {
    expect((await POST(new Request("http://test", { method: "POST", body: "{}" }))).status).toBe(400);
  });
});
