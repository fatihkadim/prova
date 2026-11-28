import { z } from "zod";
import type { Counterpart, CounterpartId, Mode, Scenario } from "@/lib/types";
import { EmotionSchema } from "@/lib/schemas";
import zkKritikBaba from "./zk-kritik-baba.json";
import zkOfkeliOgul from "./zk-ofkeli-ogul.json";
import sahneTanit from "./sahne-tanit.json";
import sahneStar from "./sahne-star.json";
import satisB2bYazilim from "./satis-b2b-yazilim.json";

const VoiceSchema = z.object({
  provider: z.enum(["freya", "elevenlabs", "openai"]),
  voiceId: z.string(),
  fallbackFreyaVoiceId: z.string().optional(),
  fallbackElevenlabsVoiceId: z.string().optional(),
  fallbackOpenaiVoice: z.string().optional(),
});

const CounterpartSchema = z.object({
  id: z.enum(["kadin", "erkek"]),
  label: z.string(),
  name: z.string(),
  age: z.number().optional(),
  relation: z.string().optional(),
  avatar: z.string().regex(/^[a-z0-9-]+$/),
  voice: VoiceSchema,
  brief: z.string().optional(),
});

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
      voice: VoiceSchema,
      avatar: z.string().optional(),
    })
    .optional(),
  question: z.string().optional(),
  followUp: z.string().optional(),
  followUps: z.array(z.string()).optional(),
  counterparts: z.array(CounterpartSchema).optional(),
  framework: z.enum(["SPIKES", "STAR", "SUNUM", "SATIS"]),
  medicalFacts: z.string().optional(),
});

// Senaryolar modül yüklenirken doğrulanır: bozuk JSON uygulamayı hemen düşürür.
export const SCENARIOS: Scenario[] = [zkKritikBaba, zkOfkeliOgul, sahneTanit, sahneStar, satisB2bYazilim].map(
  (s) => ScenarioSchema.parse(s) as Scenario,
);

/** Seçilen karşı kişiyle senaryo kimliği: "zk-kritik-baba~erkek". */
export function scenarioIdFor(baseId: string, counterpartId: CounterpartId): string {
  return `${baseId}~${counterpartId}`;
}

/** Seçeneği senaryoya uygular: ad, yaş, akrabalık, görsel, ses ve gerekiyorsa vaka özeti değişir. */
export function applyCounterpart(base: Scenario, o: Counterpart): Scenario {
  const c = base.character;
  return {
    ...base,
    id: scenarioIdFor(base.id, o.id),
    baseId: base.id,
    counterpartId: o.id,
    brief: o.brief ?? base.brief,
    character: c
      ? { ...c, name: o.name, age: o.age ?? c.age, relation: o.relation ?? c.relation, avatar: o.avatar, voice: o.voice }
      : undefined,
    interviewer: c ? undefined : { name: o.name, avatar: o.avatar, voice: o.voice },
  };
}

/**
 * Senaryoyu kimliğinden bulur. "temel~kadin" / "temel~erkek" biçimi seçilen karşı kişiyle senaryoyu döner;
 * eski kayıtlar ve bağlantılar için yalın kimlik temel senaryoyu döner.
 */
export function getScenario(id: string): Scenario | undefined {
  const [baseId, cp, ...rest] = id.split("~");
  const base = SCENARIOS.find((s) => s.id === baseId);
  if (!base || rest.length) return undefined;
  if (cp === undefined) return base;
  const option = base.counterparts?.find((o) => o.id === cp);
  return option ? applyCounterpart(base, option) : undefined;
}

/** Seçim yapılmamışsa (yalın kimlik) ilk seçeneği uygular; seçeneği olmayan senaryoyu olduğu gibi döner. */
export function withDefaultCounterpart(s: Scenario): Scenario {
  if (s.counterpartId || !s.counterparts?.length) return s;
  return applyCounterpart(s, s.counterparts[0]!);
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
