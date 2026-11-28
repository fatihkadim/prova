// INT-AJAN-7 — eğitmen asistanı: yetki, erişim kaydı, kural bayrakları, öneri süzgeci, yedek taslak.
// Tek tek: npx vitest run --project int -t "INT-AJAN-7"
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { POST as assistPOST } from "@/app/api/instructor-assist/route";
import { setLLMProviderForTests, type LLMProvider } from "@/lib/llm/client";
import { fallbackNote, listFlags, ruleFlags, runAssistant } from "@/lib/agents/assistant";
import { accessLog, loadSession, saveSession, type SessionSummary } from "@/lib/storage";
import { getScenario } from "@/lib/scenarios";
import { resetRateLimitsForTests } from "@/lib/rate-limit";
import type { Session } from "@/lib/types";
import { INSTRUCTOR_COOKIE } from "./viewer";

let demo: Session;
const zk = () => getScenario("zk-kritik-baba")!;
const post = (body: unknown, cookie = INSTRUCTOR_COOKIE) => new Request("http://test/api/instructor-assist", { method: "POST", headers: { cookie }, body: JSON.stringify(body) });
const reply = (o: unknown): LLMProvider => ({ name: "t", complete: async () => JSON.stringify(o) });

beforeAll(async () => {
  demo = (await loadSession("demo"))!;
  await saveSession({ ...demo, id: "asistan-1" } as Session, "sahip-cihaz");
});
afterEach(() => {
  setLLMProviderForTests(null);
  resetRateLimitsForTests();
  delete process.env.AGENT_ASSISTANT;
});

describe("INT-AJAN-7 eğitmen asistanı", () => {
  it("yalnızca eğitmen; olmayan karne 404; çağrı erişim kaydına 'asistan' olarak yazılır", async () => {
    expect((await assistPOST(post({ id: "asistan-1" }, "prova-rol=ogrenci"))).status).toBe(403);
    expect((await assistPOST(post({ id: "yok-boyle-bir-karne" }))).status).toBe(404);
    expect((await assistPOST(post({}))).status).toBe(400);
    const res = await assistPOST(post({ id: "asistan-1" }));
    expect(res.status).toBe(200);
    const r = (await res.json()) as { noteDraft: string; source: string; flags: unknown[] };
    expect(r.source).toBe("ajan");
    expect(r.noteDraft.length).toBeGreaterThan(20);
    expect(accessLog("asistan-1")[0]).toMatchObject({ actor: "egitmen:Test Hoca", action: "asistan" });
  });

  it("öneriler süzülür: karnede olmayan, aynı durumu öneren ve tekrarlanan adımlar atılır", async () => {
    const spikes = demo.evaluation.spikes!;
    const target = spikes.find((s) => s.status !== "kismen")!;
    const r = await runAssistant(zk(), demo, reply({
      noteDraft: "Bu bir deneme taslağıdır, yirmi karakterden uzun.",
      flags: [{ label: "Yanlış bilgi", detail: "Ziyaret saati yanlış söylendi.", severity: "dikkat" }],
      suggestions: [
        { section: "spikes", key: target.key, suggestedStatus: "kismen", reason: "Kısmen yaptı." },
        { section: "spikes", key: target.key, suggestedStatus: "yapilmadi", reason: "tekrar" },
        { section: "spikes", key: spikes[0]!.key, suggestedStatus: spikes[0]!.status, reason: "aynı" },
        { section: "sales", key: "ACILIS", suggestedStatus: "yapildi", reason: "yok" },
      ],
    }));
    expect(r.suggestions).toEqual([{ section: "spikes", key: target.key, label: target.label, from: target.status, to: "kismen", reason: "Kısmen yaptı." }]);
    expect(r.flags.at(-1)).toMatchObject({ label: "Yanlış bilgi", source: "ajan" });
  });

  it("ajan kapalıysa / bozuk cevapta kurala dayalı taslak ve bayraklar döner; dil modeli boş konuşmada çağrılmaz", async () => {
    expect((await runAssistant(zk(), demo, reply({ noteDraft: "kısa" }))).source).toBe("kural");
    process.env.AGENT_ASSISTANT = "0";
    const r = await runAssistant(zk(), demo, { name: "x", complete: async () => { throw new Error("çağrılmamalı"); } });
    expect(r).toMatchObject({ source: "kural", suggestions: [] });
    expect(r.noteDraft).toBe(fallbackNote(demo));
    delete process.env.AGENT_ASSISTANT;
    const empty = { ...demo, dialogue: [] } as Session;
    expect((await runAssistant(zk(), empty, { name: "x", complete: async () => { throw new Error("çağrılmamalı"); } })).source).toBe("kural");
  });

  it("kural bayrakları: doğrulanamayan kanıt, kısa konuşma, yapılamayan denetim", () => {
    const s = structuredClone(demo);
    s.dialogue = s.dialogue.slice(0, 2);
    s.evaluation.spikes![0] = { ...s.evaluation.spikes![0]!, status: "yapildi", evidence: [{ quote: "uydurma", evidenceFound: false }] };
    s.evaluation.review = { verified: false, revised: false, corrections: [], checkedAt: "2026-11-28T10:00:00Z" };
    const labels = ruleFlags(s).map((f) => f.label);
    expect(labels).toEqual(expect.arrayContaining(["Doğrulanamayan kanıt", "Çok kısa konuşma", "Denetim yapılamadı"]));
  });

  it("panel bayrakları yalnızca liste özetinden hesaplanır", () => {
    const base: SessionSummary = { id: "x", scenarioId: "zk-kritik-baba", mode: "zor-konusma", inputMode: "voice", createdAt: "", approved: false, score: 4, durationSec: 300, expiresAt: "" };
    expect(listFlags(base)).toEqual([]);
    expect(listFlags({ ...base, score: 2, durationSec: 45 })).toEqual(["Düşük puan", "Çok kısa"]);
    expect(listFlags({ ...base, durationSec: 0 })).toEqual(["Konuşma yok"]);
  });
});
