// Duygu → ses etiketi / klip / noktalama eşlemesi (proje.md 8.1). Tek tablo, birim testli.
// LLM düz metin üretir; etiketleri YALNIZCA ilgili adaptör ekler.
import type { ClipId, Emotion } from "@/lib/types";
import { splitSentences } from "@/lib/metrics/normalize";

export const FREYA_TAGS = ["[pause]", "[eee]", "[throat clearing]", "[mm-hmm]", "[laughter]", "[deep breath]", "[hmm]", "[cough]", "[breath]"] as const;

interface FreyaRule {
  prefix: string | null;
  betweenSentences: string | null;
  /** Yerel klip (metinden önce). LLM clip vermezse kullanılır. */
  clip: ClipId | null;
  ellipsis: boolean;
}

export const FREYA_RULES: Record<Emotion, FreyaRule> = {
  sakin: { prefix: null, betweenSentences: null, clip: null, ellipsis: false },
  rahatlamis: { prefix: "[breath]", betweenSentences: null, clip: null, ellipsis: false },
  endiseli: { prefix: "[hmm]", betweenSentences: null, clip: null, ellipsis: false },
  uzgun: { prefix: "[deep breath]", betweenSentences: "[pause]", clip: "sigh_heavy", ellipsis: true },
  agliyor: { prefix: "[breath]", betweenSentences: "[pause]", clip: "sob", ellipsis: true },
  sokta: { prefix: "[pause]", betweenSentences: "[pause]", clip: "gasp", ellipsis: false },
  ofkeli: { prefix: "[deep breath]", betweenSentences: null, clip: "angry_exhale", ellipsis: false },
};

/** Freya'ya gidecek metin: duyguya göre etiket + noktalama. */
export function applyFreyaTags(text: string, emotion: Emotion): string {
  const rule = FREYA_RULES[emotion];
  let sentences = splitSentences(stripAllTags(text));
  if (rule.ellipsis) sentences = sentences.map((s) => s.replace(/[.]$/u, "…"));
  const body = sentences.join(rule.betweenSentences ? ` ${rule.betweenSentences} ` : " ");
  return rule.prefix ? `${rule.prefix} ${body}` : body;
}

export function clipForEmotion(emotion: Emotion): ClipId | null {
  return FREYA_RULES[emotion].clip;
}

/** Her türlü köşeli parantez etiketini temizler (başka sağlayıcıya Freya etiketi sızmasın). */
export function stripAllTags(text: string): string {
  return text.replace(/\[[^\]]{1,30}\]/g, "").replace(/\s+/g, " ").trim();
}

/** ElevenLabs v3: başa duygu etiketi. Bu durumda yerel klip atlanır (ikisi aynı anda çalmasın). */
export const ELEVENLABS_TAGS: Partial<Record<Emotion, string>> = {
  uzgun: "[sad]", agliyor: "[crying]", ofkeli: "[angry]", endiseli: "[nervous]", sokta: "[gasps]",
};

export function buildElevenLabsText(text: string, emotion: Emotion): string {
  const clean = stripAllTags(text);
  const tag = ELEVENLABS_TAGS[emotion];
  return tag ? `${tag} ${clean}` : clean;
}

const OPENAI_INSTRUCTIONS: Record<Emotion, string> = {
  sakin: "Sakin ve doğal bir Türkçe ile konuş.",
  rahatlamis: "Rahatlamış, yorgun ama minnettar bir ses tonuyla konuş.",
  endiseli: "Endişeli, hızlı ve gergin bir hasta yakını gibi konuş.",
  uzgun: "Sesi titreyen, üzgün bir hasta yakını gibi yavaş konuş.",
  agliyor: "Ağlayan, kesik kesik nefes alan bir hasta yakını gibi konuş.",
  sokta: "Şok olmuş, kelimeleri zor bulan biri gibi duraksayarak konuş.",
  ofkeli: "Öfkeli, sesi yükselen bir hasta yakını gibi konuş.",
};

export function buildOpenAIInstructions(emotion: Emotion): string {
  return OPENAI_INSTRUCTIONS[emotion];
}

/** Adaptör yerel klibi kendisi mi üstleniyor? (ElevenLabs duygu etiketiyle klibi gereksiz kılar.) */
export function providerHandlesEmotionAudio(provider: string, emotion: Emotion): boolean {
  return provider === "elevenlabs" && ELEVENLABS_TAGS[emotion] !== undefined;
}
