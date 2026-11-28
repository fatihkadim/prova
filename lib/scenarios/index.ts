import { z } from "zod";
import type { Mode, Scenario } from "@/lib/types";
import { EmotionSchema } from "@/lib/schemas";
import zkKritikBaba from "./zk-kritik-baba.json";
import zkOfkeliOgul from "./zk-ofkeli-ogul.json";
import sahneTanit from "./sahne-tanit.json";
import sahneStar from "./sahne-star.json";
import satisB2bYazilim from "./satis-b2b-yazilim.json";

const ScenarioSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  mode: z.enum(["zor-konusma", "sahne", "satis"]),
  title: z.string(),
  difficulty: z.enum(["sakin", "endiseli", "ofkeli"]),
  durationMin: z.number().int().min(3).max(15),
  brief: z.string(),
  learnerRole: z.string(),
  character: z
    .object({
      name: z.string(),
      age: z.number(),
      relation: z.string(),
      backstory: z.string().optional(),
      quote: z.string().optional(),
      personality: z.string(),
      startEmotion: EmotionSchema,
      startMood: z.number().min(0).max(100).optional(),
      knows: z.string(),
      hiddenInfo: z.array(z.string()),
      questions: z.array(z.string()).optional(),
      triggers: z.object({ onJargon: z.string(), onBluntNews: z.string(), onEmpathy: z.string(), onRush: z.string() }),
      voice: z.object({ provider: z.enum(["freya", "elevenlabs", "openai"]), voiceId: z.string() }),
    })
    .optional(),
  question: z.string().optional(),
  followUp: z.string().optional(),
  followUps: z.array(z.string()).optional(),
  framework: z.enum(["SPIKES", "STAR", "SUNUM", "SATIS"]),
  medicalFacts: z.string().optional(),
});

// Senaryolar modül yüklenirken doğrulanır: bozuk JSON uygulamayı hemen düşürür.
export const SCENARIOS: Scenario[] = [zkKritikBaba, zkOfkeliOgul, sahneTanit, sahneStar, satisB2bYazilim].map(
  (s) => ScenarioSchema.parse(s) as Scenario,
);

export function getScenario(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

export function scenariosByMode(mode: Mode): Scenario[] {
  return SCENARIOS.filter((s) => s.mode === mode);
}

export function startMood(s: Scenario): number {
  return s.character?.startMood ?? (s.mode === "sahne" ? 70 : 50);
}

/** Karakterin ekranda görünen adı (Sahne modunda mülakatçı). */
export function characterName(s: Scenario): string {
  return s.character?.name ?? "Mülakatçı";
}
