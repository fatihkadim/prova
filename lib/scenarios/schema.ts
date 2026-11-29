// Senaryo şeması: hazır senaryolar modül yüklenirken, eğitmen senaryoları kaydedilirken ve okunurken doğrulanır.
import { z } from "zod";
import { EmotionSchema } from "@/lib/schemas";

// Ses kimlikleri sağlayıcının kısa kimlikleridir; uzunluk sınırı eğitmen senaryosu dosyalarını küçük tutar.
const voiceId = z.string().min(1).max(100);
const VoiceSchema = z.object({
  provider: z.enum(["freya", "elevenlabs", "openai"]),
  voiceId,
  fallbackFreyaVoiceId: voiceId.optional(),
  fallbackElevenlabsVoiceId: voiceId.optional(),
  fallbackOpenaiVoice: voiceId.optional(),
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

export const ScenarioSchema = z.object({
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
      avatar: z.string().regex(/^[a-z0-9-]+$/).optional(),
    })
    .optional(),
  custom: z.object({ createdBy: z.string().max(60), createdAt: z.string().max(40) }).optional(),
  question: z.string().optional(),
  followUp: z.string().optional(),
  followUps: z.array(z.string()).optional(),
  counterparts: z.array(CounterpartSchema).optional(),
  framework: z.enum(["SPIKES", "STAR", "SUNUM", "SATIS"]),
  medicalFacts: z.string().optional(),
  needsCv: z.boolean().optional(),
  /** Telefon görüşmesi olarak yazılmış senaryo: telefon botunda yalnızca bunlar listelenir. */
  channel: z.enum(["telefon"]).optional(),
  context: z.enum(["saglik", "is", "gundelik", "satis", "pazarlik", "mulakat"]).optional(),
  gazeImportance: z.enum(["yok", "dusuk", "normal", "yuksek"]).optional(),
});

// Eğitmen senaryosu: metinler karakter prompt'una girer. Uzunluklar sınırlanır, satır sonu dışındaki kontrol
// karakterleri reddedilir; yalnızca karakterli modlar (Zor Konuşma, Satış) ve "egt-" kimliği.
const text = (max: number, min = 1) => z.string().trim().min(min).max(max).refine((s) => !/[\u0000-\u0009\u000b-\u001f\u007f]/.test(s), "Geçersiz karakter");

const CustomCharacterScenarioSchema = ScenarioSchema.extend({
  // egt-: eğitmen senaryosu (herkese görünür) · kul-: kullanıcının kendi senaryosu (yalnızca sahibine görünür)
  id: z.string().regex(/^(egt|kul)-[a-z0-9-]{3,60}$/),
  mode: z.enum(["zor-konusma", "satis"]),
  framework: z.enum(["SPIKES", "SATIS"]),
  title: text(80),
  brief: text(900, 40),
  learnerRole: text(300, 10),
  durationMin: z.number().int().min(3).max(15),
  character: z.object({
    name: text(40),
    age: z.number().int().min(16).max(99),
    relation: text(80),
    backstory: text(500).optional(),
    quote: text(200).optional(),
    personality: text(500, 10),
    startEmotion: EmotionSchema,
    startMood: z.number().min(0).max(100).optional(),
    knows: text(600, 10),
    hiddenInfo: z.array(text(300)).min(2).max(6),
    questions: z.array(text(200)).min(2).max(6).optional(),
    triggers: z.object({ onJargon: text(300), onBluntNews: text(300), onEmpathy: text(300), onRush: text(300) }),
    voice: VoiceSchema,
    avatar: z.string().regex(/^[a-z0-9-]+$/),
  }),
  custom: z.object({ createdBy: z.string().max(60), createdAt: z.string().max(40), owner: z.string().regex(/^[a-f0-9]{64}$/).optional() }),
  medicalFacts: text(1500).optional(),
  question: z.undefined().optional(),
  followUp: z.undefined().optional(),
  followUps: z.undefined().optional(),
  counterparts: z.undefined().optional(),
  context: z.enum(["saglik", "is", "gundelik", "satis", "pazarlik"]).optional(),
}).refine((s) => (s.mode === "satis") === (s.framework === "SATIS"), { message: "Mod ile çerçeve uyuşmuyor", path: ["framework"] })
  .refine((s) => !s.context || (s.mode === "satis") === (s.context === "satis" || s.context === "pazarlik"), { message: "Mod ile bağlam uyuşmuyor", path: ["context"] })
  // Kullanıcı senaryosunun sahibi olmak zorunda; eğitmen senaryosunun sahibi olamaz.
  .refine((s) => s.id.startsWith("kul-") === !!s.custom.owner, { message: "Senaryo sahibi kimlikle uyuşmuyor", path: ["custom", "owner"] });

/** Kullanıcının kendi mülakat senaryosu: karakter yok, tek mülakatçı (kadın ya da erkek), soru + takip soruları. */
const CustomInterviewScenarioSchema = ScenarioSchema.extend({
  id: z.string().regex(/^kul-[a-z0-9-]{3,60}$/),
  mode: z.literal("sahne"),
  framework: z.literal("STAR"),
  context: z.literal("mulakat"),
  title: text(80),
  brief: text(900, 40),
  learnerRole: text(300, 10),
  durationMin: z.number().int().min(3).max(15),
  question: text(300, 10),
  followUps: z.array(text(240)).min(3).max(8),
  counterparts: z.array(CounterpartSchema.extend({ name: text(40), relation: text(80) })).length(1),
  character: z.undefined().optional(),
  custom: z.object({ createdBy: z.string().max(60), createdAt: z.string().max(40), owner: z.string().regex(/^[a-f0-9]{64}$/) }),
  medicalFacts: text(1500).optional(),
  followUp: z.undefined().optional(),
  needsCv: z.undefined().optional(),
});

export const CustomScenarioSchema = z.union([CustomCharacterScenarioSchema, CustomInterviewScenarioSchema]);
