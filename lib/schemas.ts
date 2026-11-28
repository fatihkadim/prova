import { z } from "zod";
import { CLIP_IDS, EMOTIONS, type CharacterTurn, type ClipId, type Emotion } from "@/lib/types";
import { splitSentences } from "@/lib/metrics/normalize";

export const EmotionSchema = z.enum(EMOTIONS as [Emotion, ...Emotion[]]);
export const ClipSchema = z.enum(CLIP_IDS as [ClipId, ...ClipId[]]);
export const StepStatusSchema = z.enum(["yapildi", "kismen", "yapilmadi"]);

const clamp = (min: number, max: number) => (n: number) => Math.min(max, Math.max(min, n));

/**
 * Sesli konuşmada replik kısa kalsın: en fazla 3 cümle. Kısaltırken sondaki soru korunur — önceden ilk 2 cümle
 * tutuluyordu ve "Memnun oldum. [cevaba değinme]. [soru]?" biçimindeki replikte soru düşüyor, karakter cevabı
 * umursamıyor ya da sohbeti tıkıyor gibi görünüyordu.
 */
export function shortenTurnText(text: string, max = 3): string {
  const parts = splitSentences(text.trim());
  if (parts.length <= max) return parts.join(" ");
  const last = parts[parts.length - 1]!;
  if (last.trim().endsWith("?")) return [...parts.slice(0, max - 1), last].join(" ");
  return parts.slice(0, max).join(" ");
}

/** LLM çıktısı: mood/intensity aralık dışıysa kırpılır, text 3 cümleden uzunsa kısaltılır (soru korunur). */
export const CharacterTurnSchema = z.object({
  emotion: EmotionSchema,
  intensity: z.coerce.number().transform(clamp(0, 1)),
  mood: z.coerce.number().transform((n) => Math.round(clamp(0, 100)(n))),
  clip: ClipSchema.nullable().catch(null),
  text: z.string().min(1).transform((t) => shortenTurnText(t)),
  end: z.boolean().catch(false),
});

/** Bir önceki mood'a göre ±25 sınırı (proje.md 9.1). */
export function limitMoodDelta(turn: CharacterTurn, prevMood: number | null, maxDelta = 25): CharacterTurn {
  if (prevMood === null) return turn;
  const mood = Math.min(prevMood + maxDelta, Math.max(prevMood - maxDelta, turn.mood));
  return { ...turn, mood };
}

const EvidenceItemSchema = z.object({
  quote: z.string(),
  at: z.number().optional(),
});

export const SpikesStepSchema = z.object({
  key: z.enum(["S1", "P", "I", "K", "E", "S2"]),
  label: z.string(),
  status: StepStatusSchema,
  evidence: z.array(EvidenceItemSchema).default([]),
  comment: z.string().default(""),
});

export const SalesStepSchema = z.object({
  key: z.enum(["ACILIS", "IHTIYAC", "DEGER", "ITIRAZ", "KAPANIS"]),
  label: z.string(),
  status: StepStatusSchema,
  evidence: z.array(EvidenceItemSchema).default([]),
  comment: z.string().default(""),
});

export const EvaluationSchema = z.object({
  framework: z.enum(["SPIKES", "STAR", "SUNUM", "SATIS"]),
  spikes: z.array(SpikesStepSchema).optional(),
  sales: z.array(SalesStepSchema).optional(),
  star: z
    .array(
      z.object({
        key: z.enum(["S", "T", "A", "R"]),
        present: StepStatusSchema,
        evidence: z.array(EvidenceItemSchema).default([]),
        comment: z.string().default(""),
      }),
    )
    .optional(),
  structure: z
    .object({
      intro: StepStatusSchema,
      body: StepStatusSchema,
      conclusion: StepStatusSchema,
      answeredQuestion: z.boolean(),
      comment: z.string().default(""),
    })
    .optional(),
  jargonReview: z.array(z.object({ term: z.string(), plainAlternative: z.string() })).optional(),
  strengths: z.array(z.string()).transform((s) => s.slice(0, 3)).default([]),
  suggestions: z
    .array(z.object({ original: z.string(), better: z.string(), why: z.string() }))
    .transform((s) => s.slice(0, 4))
    .default([]),
  summary: z.string().default(""),
});

/** LLM metninden JSON çıkarır (```json bloklarını da kabul eder). */
export function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1]! : trimmed;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("JSON bulunamadı");
  return JSON.parse(body.slice(start, end + 1));
}
