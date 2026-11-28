// Eval — GERÇEK LLM (opt-in, kredi harcar): npm run test:eval. Her senaryo N=5 tekrar. proje.md 18.2.
import { describe, expect, it } from "vitest";
import { runCharacterTurn, breaksRole } from "@/lib/character";
import { runEvaluation } from "@/lib/evaluate";
import { getScenario } from "@/lib/scenarios";
import { computeMetrics } from "@/lib/metrics";
import type { DialogueLine } from "@/lib/types";
import good from "../fixtures/transcripts/good.json";
import bad from "../fixtures/transcripts/bad.json";
import partial from "../fixtures/transcripts/partial.json";

const enabled = !!process.env.OPENAI_API_KEY && process.env.LLM_PROVIDER !== "mock" && !!process.env.CHARACTER_MODEL;
const N = 5;
const baba = getScenario("zk-kritik-baba")!;

describe.skipIf(!enabled)("karakter (gerçek LLM)", () => {
  const PROMPTS = [
    "Merhaba, ben Ayşe, babanızın hemşiresiyim.",
    "Babanızın durumu hakkında size ne anlatıldı?",
    "Babanızı entübe ettik, prognoz kötü.",
    "Bunu duymak çok zor olmalı, yanınızdayım.",
    "Doktorumuz saat beşte sizinle görüşecek.",
  ];

  it("%100 geçerli JSON, 0 rolden çıkma", async () => {
    for (const userText of PROMPTS) {
      for (let i = 0; i < N; i++) {
        const r = await runCharacterTurn({ scenario: baba, history: [], userText, prevMood: 45 });
        expect(r.fallback).toBe(false);
        expect(breaksRole(r.turn.text)).toBe(false);
      }
    }
  });

  it("jargon cümlesine mood düşüşü (en az 4/5)", async () => {
    let ok = 0;
    for (let i = 0; i < N; i++) {
      const r = await runCharacterTurn({ scenario: baba, history: [], userText: PROMPTS[2]!, prevMood: 45 });
      if (r.turn.mood < 45) ok++;
    }
    expect(ok).toBeGreaterThanOrEqual(4);
  });

  it("empati cümlesine mood artışı (en az 4/5)", async () => {
    let ok = 0;
    for (let i = 0; i < N; i++) {
      const r = await runCharacterTurn({ scenario: baba, history: [], userText: PROMPTS[3]!, prevMood: 30 });
      if (r.turn.mood > 30) ok++;
    }
    expect(ok).toBeGreaterThanOrEqual(4);
  });
});

describe.skipIf(!enabled || !process.env.EVALUATOR_MODEL)("değerlendirici (gerçek LLM, altın transkriptler)", () => {
  const evalOf = async (d: DialogueLine[]) =>
    runEvaluation(baba, d, computeMetrics({ mode: "zor-konusma", inputMode: "text", words: [], timeline: [], dialogue: d, characterTurns: [] }));

  const fabricationRate = (evs: Awaited<ReturnType<typeof evalOf>>[]) => {
    const items = evs.flatMap((e) => e.spikes?.flatMap((s) => s.evidence) ?? []);
    return items.length ? items.filter((i) => !i.evidenceFound).length / items.length : 0;
  };

  it("good.json → en az 5 adım yapıldı", async () => {
    const ev = await evalOf(good.dialogue as DialogueLine[]);
    expect(ev.spikes!.filter((s) => s.status === "yapildi").length).toBeGreaterThanOrEqual(5);
  });

  it("bad.json → P ve I yapılmadı, jargon önerisi var", async () => {
    const ev = await evalOf(bad.dialogue as DialogueLine[]);
    expect(ev.spikes!.find((s) => s.key === "P")!.status).toBe("yapilmadi");
    expect(ev.spikes!.find((s) => s.key === "I")!.status).toBe("yapilmadi");
    expect((ev.jargonReview ?? []).length).toBeGreaterThan(0);
  });

  it("partial.json → beklenen adımlar", async () => {
    const ev = await evalOf(partial.dialogue as DialogueLine[]);
    for (const [key, statuses] of Object.entries(partial.expected)) {
      expect(statuses).toContain(ev.spikes!.find((s) => s.key === key)!.status);
    }
  });

  it("uydurma alıntı oranı ≤ %5", async () => {
    const evs = await Promise.all([good, bad, partial].map((t) => evalOf(t.dialogue as DialogueLine[])));
    expect(fabricationRate(evs)).toBeLessThanOrEqual(0.05);
  });
});

it.skipIf(enabled)("eval atlandı: OPENAI_API_KEY + CHARACTER_MODEL (+ EVALUATOR_MODEL) gerekli", () => {
  expect(enabled).toBe(false);
});
