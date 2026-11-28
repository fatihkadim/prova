// INT-AJAN-4 — kişisel antrenör: istatistik, öneri, ajan planı, gizlilik (konuşma metni modele gitmez), API.
// Tek tek: npx vitest run --project int -t "INT-AJAN-4"
import { afterEach, describe, expect, it } from "vitest";
import { GET as trainerGET, POST as trainerPOST } from "@/app/api/antrenor/route";
import { setLLMProviderForTests, type LLMProvider, type LLMRequest } from "@/lib/llm/client";
import { buildTrainerPrompt, clearTrainerCacheForTests, computeStats, deterministicPlan, recommendScenario, runTrainer, weakSteps } from "@/lib/agents/trainer";
import { allScenarios } from "@/lib/scenarios";
import { loadOwnerSessions, saveSession } from "@/lib/storage";
import { viewerFromCookieHeader } from "@/lib/privacy/consent";
import type { Mode, Session, SpikesKey, StepStatus } from "@/lib/types";
import { SPIKES_LABELS } from "@/lib/types";
import { consentCookie } from "./viewer";

const SECRET = "GİZLİ-CÜMLE-Kerem-0532";
const KEYS: SpikesKey[] = ["S1", "P", "I", "K", "E", "S2"];

function session(id: string, createdAt: string, statuses: Partial<Record<SpikesKey, StepStatus>>, extra: Partial<Session> = {}): Session {
  return {
    id, scenarioId: "zk-kritik-baba~erkek", mode: "zor-konusma", inputMode: "text", createdAt,
    dialogue: [{ speaker: "user", text: `${SECRET} merhaba`, t: 1000 }], words: [], timeline: [],
    metrics: { measured: false, speakingTimeSec: 0, wpm: 0, longPauses: { count: 0, items: [] }, fillers: { total: 0, perMin: 0, byWord: {}, at: [] }, moodCurve: [] },
    evaluation: {
      framework: "SPIKES",
      spikes: KEYS.map((key) => {
        const status = statuses[key] ?? "yapilmadi";
        return { key, label: SPIKES_LABELS[key], status, evidence: status === "yapilmadi" ? [] : [{ quote: SECRET, evidenceFound: true }], comment: "" };
      }),
      strengths: [], suggestions: [], summary: SECRET,
    },
    ...extra,
  };
}

function scripted(reply: (req: LLMRequest) => string) {
  const calls: LLMRequest[] = [];
  const p: LLMProvider & { calls: LLMRequest[] } = { name: "test", calls, async complete(req) { calls.push(req); return reply(req); } };
  return p;
}

afterEach(() => {
  setLLMProviderForTests(null);
  clearTrainerCacheForTests();
  delete process.env.AGENT_TRAINER;
});

describe("INT-AJAN-4 antrenör istatistikleri", () => {
  it("adım oranları, eğitmen düzeltmesi, kanıtsız adım ve eğilim doğru hesaplanır", () => {
    const sessions = [
      session("a", "2026-11-01T10:00:00Z", { S1: "yapildi", K: "yapildi" }),
      session("b", "2026-11-02T10:00:00Z", { S1: "yapildi", K: "kismen" }),
      session("c", "2026-11-03T10:00:00Z", { S1: "yapildi", K: "yapildi", E: "yapildi", S2: "yapildi", P: "yapildi" }),
      // E "yapıldı" ama kanıtı doğrulanamadı → yapılmamış sayılır
      session("d", "2026-11-04T10:00:00Z", { S1: "yapildi", K: "yapildi", S2: "yapildi", P: "yapildi", I: "yapildi" }),
    ];
    sessions[3]!.evaluation.spikes!.find((s) => s.key === "E")!.status = "yapildi";
    sessions[3]!.evaluation.spikes!.find((s) => s.key === "E")!.evidence = [{ quote: "uydurma", evidenceFound: false }];
    // Eğitmen b'deki K'yı "yapıldı" yaptı
    sessions[1]!.instructor = { approved: true, note: "", at: "2026-11-02T12:00:00Z", edits: { spikes: sessions[1]!.evaluation.spikes!.map((s) => (s.key === "K" ? { ...s, status: "yapildi" as const } : s)) } };

    const st = computeStats(sessions);
    expect(st.sessionCount).toBe(4);
    expect(st.byScenario).toEqual({ "zk-kritik-baba": 4 });
    const step = (k: string) => st.steps.find((s) => s.key === k)!;
    expect(step("K")).toMatchObject({ done: 4, partial: 0, missed: 0, rate: 1 });
    expect(step("E")).toMatchObject({ done: 1, missed: 3, rate: 0.3 }); // 0,25 → tek ondalık
    expect(step("I").rate).toBe(0.3);
    expect(st.steps[0]!.rate).toBeLessThanOrEqual(st.steps.at(-1)!.rate);
    expect(st.trend).toBe("yukseliyor");
    expect(weakSteps(st).map((s) => s.key)).toEqual(expect.arrayContaining(["E", "I"]));
    expect(recommendScenario(st, allScenarios())!.framework).toBe("SPIKES");
  });

  it("özellik testi: rastgele karne kümelerinde değişmezler korunur", () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const statuses: StepStatus[] = ["yapildi", "kismen", "yapilmadi"];
    const modes: Mode[] = ["zor-konusma", "sahne", "satis"];
    for (let run = 0; run < 200; run++) {
      const n = Math.floor(rnd() * 12);
      const list = Array.from({ length: n }, (_, i) => {
        const s = session(`p${run}-${i}`, new Date(Date.UTC(2026, 10, 1 + Math.floor(rnd() * 27))).toISOString(),
          Object.fromEntries(KEYS.map((k) => [k, statuses[Math.floor(rnd() * 3)]!])));
        s.mode = modes[Math.floor(rnd() * 3)]!;
        return s;
      });
      const st = computeStats(list);
      expect(st.sessionCount).toBe(n);
      expect(Object.values(st.byMode).reduce((a, b) => a + b, 0)).toBe(n);
      for (const s of st.steps) {
        expect(s.done + s.partial + s.missed).toBe(s.total);
        expect(s.rate).toBeGreaterThanOrEqual(0);
        expect(s.rate).toBeLessThanOrEqual(1);
      }
      for (let i = 1; i < st.steps.length; i++) expect(st.steps[i - 1]!.rate).toBeLessThanOrEqual(st.steps[i]!.rate);
      for (const sc of st.scores) expect(sc.score >= 1 && sc.score <= 5).toBe(true);
      const plan = deterministicPlan(st, allScenarios());
      expect(plan.focus.length).toBeLessThanOrEqual(3);
      expect(allScenarios().some((s) => s.id === plan.nextScenarioId)).toBe(true);
    }
  });
});

describe("INT-AJAN-4 antrenör ajanı", () => {
  const sessions = [session("x", "2026-11-01T10:00:00Z", { S1: "yapildi" }), session("y", "2026-11-02T10:00:00Z", { S1: "yapildi", K: "yapildi" })];

  it("dil modeline konuşma metni, alıntı ya da özet GİTMEZ; yalnızca toplu sayılar gider", async () => {
    const p = scripted(() => JSON.stringify({ headline: "Duygulara yanıt verin.", focus: [{ title: "Empati", why: "%0", drill: "3 sn susun." }], encouragement: "İyi.", nextScenarioId: "zk-ofkeli-ogul", nextReason: "Öfkeli yakın." }));
    const plan = await runTrainer(computeStats(sessions), allScenarios(), p);
    expect(plan).toMatchObject({ source: "ajan", nextScenarioId: "zk-ofkeli-ogul", headline: "Duygulara yanıt verin." });
    const sent = p.calls.map((c) => c.system + c.messages.map((m) => m.content).join("")).join("");
    expect(sent).not.toContain(SECRET);
    expect(sent).not.toContain("Kerem");
    expect(buildTrainerPrompt(computeStats(sessions), allScenarios())).toContain("SPIKES/E Duygulara yanıt: %0");
  });

  it("listede olmayan senaryo önerisi yerine kuralın önerisi kullanılır", async () => {
    const p = scripted(() => JSON.stringify({ headline: "x", focus: [{ title: "a", why: "b", drill: "c" }], encouragement: "", nextScenarioId: "uydurma-senaryo", nextReason: "?" }));
    const plan = await runTrainer(computeStats(sessions), allScenarios(), p);
    expect(plan.nextScenarioId).toBe(deterministicPlan(computeStats(sessions), allScenarios()).nextScenarioId);
  });

  it("geçersiz cevapta, kapalıyken ve hiç karne yokken kurala dayalı plan döner", async () => {
    expect((await runTrainer(computeStats(sessions), allScenarios(), scripted(() => "bozuk"))).source).toBe("kural");
    process.env.AGENT_TRAINER = "0";
    const never = scripted(() => { throw new Error("çağrılmamalı"); });
    expect((await runTrainer(computeStats(sessions), allScenarios(), never)).source).toBe("kural");
    delete process.env.AGENT_TRAINER;
    expect((await runTrainer(computeStats([]), allScenarios(), never)).source).toBe("kural");
    expect(never.calls).toHaveLength(0);
  });
});

describe("INT-AJAN-4 /api/antrenor", () => {
  it("rızasız POST 403; GET ücretsiz kural planı; rızalı cihazda ajan planı üretilir ve önbellekten döner", async () => {
    expect((await trainerPOST(new Request("http://test/api/antrenor", { method: "POST" }))).status).toBe(403);
    const empty = (await (await trainerGET(new Request("http://test/api/antrenor"))).json()) as { stats: { sessionCount: number } };
    expect(empty.stats.sessionCount).toBe(0);

    const cookie = await consentCookie();
    const owner = viewerFromCookieHeader(cookie).owner!;
    await saveSession(session("antrenor-1", "2026-11-05T10:00:00Z", { S1: "yapildi" }), owner);
    await saveSession(session("antrenor-2", "2026-11-06T10:00:00Z", { S1: "yapildi", K: "yapildi" }), owner);
    await saveSession(session("baskasi-1", "2026-11-06T11:00:00Z", { S1: "yapildi" }), "baska-cihaz");
    expect((await loadOwnerSessions(owner)).map((s) => s.id).sort()).toEqual(["antrenor-1", "antrenor-2"]);
    expect(await loadOwnerSessions(null)).toEqual([]);

    const p = scripted((req) => {
      expect(req.purpose).toBe("trainer");
      return JSON.stringify({ headline: "Plan", focus: [{ title: "a", why: "b", drill: "c" }], encouragement: "", nextScenarioId: "zk-kritik-baba", nextReason: "r" });
    });
    setLLMProviderForTests(p);
    const req = () => new Request("http://test/api/antrenor", { method: "POST", headers: { cookie } });
    const first = (await (await trainerPOST(req())).json()) as { stats: { sessionCount: number }; plan: { source: string } };
    expect(first.stats.sessionCount).toBe(2); // başka cihazın karnesi sayılmaz
    expect(first.plan.source).toBe("ajan");
    await trainerPOST(req());
    expect(p.calls).toHaveLength(1);

    const got = (await (await trainerGET(new Request("http://test/api/antrenor", { headers: { cookie } }))).json()) as { plan: { source: string } };
    expect(got.plan.source).toBe("kural");
    expect(p.calls).toHaveLength(1);
  });
});
