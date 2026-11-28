// Canlı koç: prova sırasında, karakter cevap verdikten sonra ekranda beliren kısa, sessiz bir ipucu.
// İsteğe bağlıdır (varsayılan kapalı). Önce ücretsiz kurallar bakar; kural bir şey bulmazsa ajan (hızlı model)
// çoğu turda susmayı seçer. Koç konuşmayı asla bekletmez: istemci isteği arka planda yapar.
import { z } from "zod";
import type { CoachHint, DialogueLine, Scenario } from "@/lib/types";
import { serverConfig } from "@/lib/config";
import { characterName } from "@/lib/scenarios";
import { findJargonInSentence } from "@/lib/metrics/jargon";
import { normalizeTr } from "@/lib/metrics/normalize";
import type { LLMProvider } from "@/lib/llm/client";
import { oneLine, runAgent, transcriptText } from "./run";

const EMPATHY = ["zor olmalı", "çok zor", "anlıyorum", "yanınızdayım", "buradayım", "üzgünüm", "haklısınız", "endişenizi", "anlaşılır"].map(normalizeTr);
const HEAVY = new Set(["agliyor", "sokta", "uzgun", "ofkeli"]);
const hasAny = (text: string, list: string[]) => list.some((k) => normalizeTr(text).includes(k));
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

/**
 * Kurala dayalı ipucu (dil modeli yok). Son kullanıcı satırı ve karakterin ona tepkisine bakar.
 * Öncelik: jargon > aceleci uzun konuşma > duyguya yanıt vermeme > empatiyi takdir.
 */
export function ruleHint(s: Scenario, history: DialogueLine[]): CoachHint | null {
  const lastUser = [...history].reverse().find((l) => l.speaker === "user");
  if (!lastUser) return null;
  const idx = history.lastIndexOf(lastUser);
  const before = history.slice(0, idx).reverse().find((l) => l.speaker === "character");
  if (s.framework === "SPIKES") {
    const terms = findJargonInSentence(lastUser.text);
    if (terms.length) return { hint: `"${terms[0]}" yerine günlük dilde bir karşılık kullanın.`, kind: "jargon", tone: "uyari", source: "kural" };
  }
  if (words(lastUser.text) > 70 && s.mode !== "sahne") {
    return { hint: "Uzun konuştunuz; kısa cümlelerle ilerleyin ve karşınızdakine söz bırakın.", kind: "acele", tone: "uyari", source: "kural" };
  }
  if (before?.emotion && HEAVY.has(before.emotion) && s.mode !== "sahne") {
    if (!hasAny(lastUser.text, EMPATHY)) {
      return { hint: `${characterName(s)} zor bir an yaşıyor: önce duyguyu karşılayın, sonra bilgiye dönün.`, kind: "empati", tone: "ipucu", source: "kural" };
    }
    return { hint: "Duyguyu karşıladınız, güzel. Şimdi kısa bir sessizlik bırakın.", kind: "olumlu", tone: "tebrik", source: "kural" };
  }
  return null;
}

export const CoachSchema = z.object({
  hint: z.string().transform((h) => oneLine(h, 110)),
  kind: z.enum(["empati", "jargon", "acele", "soru", "yapi", "olumlu", "diger"]).catch("diger"),
  tone: z.enum(["ipucu", "uyari", "tebrik"]).catch("ipucu"),
});

const GOALS: Record<string, string> = {
  SPIKES: "ortamı hazırlama, algıyı öğrenme, izin isteme, bilgiyi sade dille verme, duygulara yanıt, özet ve plan",
  SATIS: "açılış ve gündem, ihtiyacı soru sorarak keşfetme, değeri ihtiyaca bağlama, itirazı karşılama, somut sonraki adım",
  STAR: "durum, görev, kendi eylemi ('ben'), ölçülebilir sonuç",
  SUNUM: "net giriş, en fazla üç ana nokta, güçlü kapanış, soruya doğrudan cevap",
};

export function buildCoachPrompt(s: Scenario, history: DialogueLine[]): string {
  return `Sen bir iletişim provasında kulağa fısıldayan sessiz bir KOÇSUN. Kullanıcı ${oneLine(s.learnerRole, 200)}
Hedef adımlar: ${GOALS[s.framework] ?? s.framework}.
Son konuşmaya bak ve kullanıcıya, BİR SONRAKİ cümlesinde işine yarayacak tek bir kısa ipucu ver (en fazla 12 kelime,
emir kipi, "siz"). Cevabı kullanıcının yerine yazma, karakterin gizli bilgilerini söyleme. Belirgin bir fırsat ya da
hata yoksa SUS: hint boş olsun. Çoğu turda susmak doğrudur.

KONUŞMA (son satırlar):
${transcriptText(history, characterName(s), 10)}

ÇIKTI: Yalnızca {"hint": "...", "kind": "empati|jargon|acele|soru|yapi|olumlu|diger", "tone": "ipucu|uyari|tebrik"}`;
}

export interface CoachHintReq { kind: "coach"; scenario: Scenario; history: DialogueLine[] }

/** Kural → ajan. null = bu turda söylenecek bir şey yok (ya da koç çalışamadı). */
export async function runCoach(s: Scenario, history: DialogueLine[], provider?: LLMProvider): Promise<CoachHint | null> {
  if (!history.some((l) => l.speaker === "user")) return null;
  const rule = ruleHint(s, history);
  if (rule) return rule;
  if (!serverConfig.agentEnabled("coach")) return null;
  const hint: CoachHintReq = { kind: "coach", scenario: s, history };
  const r = await runAgent(
    { purpose: "coach", model: serverConfig.agentFastModel(), system: buildCoachPrompt(s, history), schema: CoachSchema, timeoutMs: 6000, hint, attempts: 1 },
    provider,
  );
  if (!r.ok || !r.data.hint) return null;
  return { ...r.data, source: "ajan" };
}
