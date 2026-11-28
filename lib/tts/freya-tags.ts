// Duygu → ses etiketi / klip / noktalama eşlemesi (proje.md 8.1). Tek tablo, birim testli.
// LLM düz metin üretir; etiketleri YALNIZCA ilgili adaptör ekler.
import type { ClipId, Emotion } from "@/lib/types";
import { splitSentences } from "@/lib/metrics/normalize";

export const FREYA_TAGS = ["[pause]", "[eee]", "[throat clearing]", "[mm-hmm]", "[laughter]", "[deep breath]", "[hmm]", "[cough]", "[breath]"] as const;
/**
 * tts-1-hd'de sesli OKUNAN ya da sonraki kelimeyi bozan etiketler (28 Kasım, Freya çıktısı whisper ile geri dinlendi):
 * "[pause]"→"paus", "[breath]"→"Breath/Bref" (12'de 11 bozuk), "[deep breath]"→"Deep breath" (12'de 6 bozuk),
 * "[hmm]" ilk kelimeyi bozabiliyor ("Ne…"→"He, nes"). Etiketsiz metin 12/12 doğru → Freya'ya etiket GÖNDERİLMEZ.
 */
export const FREYA_SPOKEN_TAGS = ["[pause]", "[cough]", "[throat clearing]", "[breath]", "[deep breath]", "[hmm]"] as const;

interface FreyaRule {
  prefix: string | null;
  betweenSentences: string | null;
  /** Yerel klip (metinden önce). LLM clip vermezse kullanılır. */
  clip: ClipId | null;
  ellipsis: boolean;
}

export const FREYA_RULES: Record<Emotion, FreyaRule> = {
  sakin: { prefix: null, betweenSentences: null, clip: null, ellipsis: false },
  rahatlamis: { prefix: null, betweenSentences: null, clip: null, ellipsis: false },
  endiseli: { prefix: null, betweenSentences: null, clip: null, ellipsis: false },
  uzgun: { prefix: null, betweenSentences: null, clip: "sigh_heavy", ellipsis: true },
  agliyor: { prefix: null, betweenSentences: null, clip: "sob", ellipsis: true },
  sokta: { prefix: null, betweenSentences: null, clip: "gasp", ellipsis: true },
  ofkeli: { prefix: null, betweenSentences: null, clip: "angry_exhale", ellipsis: false },
};

/** Freya'ya gidecek metin: duygu yalnızca noktalamayla verilir (etiketler okunuyor, bkz. FREYA_SPOKEN_TAGS). */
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
