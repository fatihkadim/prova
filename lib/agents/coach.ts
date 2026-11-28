// Canlı koç: prova sırasında, karakter cevap verdikten sonra ekranda beliren kısa, sessiz bir ipucu.
// İsteğe bağlıdır (varsayılan kapalı). Önce ücretsiz kurallar bakar; kural bir şey bulmazsa ajan (hızlı model)
// çoğu turda susmayı seçer. Koç konuşmayı asla bekletmez: istemci isteği arka planda yapar.
import { z } from "zod";
import type { CoachHint, CoachProgress, DialogueLine, Scenario } from "@/lib/types";
import { COACH_STEPS } from "./coach-live";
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
  if (s.framework === "SPIKES" && (s.context ?? "saglik") === "saglik") {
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
  example: z.string().optional().catch(undefined).transform((e) => (e ? oneLine(e, 120) : undefined)),
  done: z.array(z.string()).catch([]),
  next: z.string().nullable().optional().catch(null),
});

const GOALS: Record<string, string> = {
  SPIKES: "ortamı hazırlama, algıyı öğrenme, izin isteme, bilgiyi sade dille verme, duygulara yanıt, özet ve plan",
  SATIS: "açılış ve gündem, ihtiyacı soru sorarak keşfetme, değeri ihtiyaca bağlama, itirazı karşılama, somut sonraki adım",
  STAR: "durum, görev, kendi eylemi ('ben'), ölçülebilir sonuç",
  SUNUM: "net giriş, en fazla üç ana nokta, güçlü kapanış, soruya doğrudan cevap",
};

export function buildCoachPrompt(s: Scenario, history: DialogueLine[], previous: string[] = []): string {
  const steps = COACH_STEPS[s.framework];
  return `Sen bir iletişim provasında kullanıcının kulağına fısıldayan bir KOÇSUN. Kullanıcı ${oneLine(s.learnerRole, 200)}
Hedef: ${GOALS[s.framework] ?? s.framework}.

ADIMLAR (anahtar: ad):
${steps.map((st) => `- ${st.key}: ${st.label}`).join("\n")}

GÖREV: Konuşmanın tamamına bak.
1) done: kullanıcının şimdiye kadar gerçekten yaptığı adımların anahtarları (kanıt yoksa sayma).
2) next: şu an en çok işe yarayacak adımın anahtarı (hepsi yapıldıysa null).
3) hint: kullanıcının BİR SONRAKİ cümlesi için tek, somut bir hamle (en fazla 12 kelime, emir kipi, "siz"). Karakterin
   son söylediğine bağla: neye tepki vermeli, neyi sormalı, neyi kısaltmalı. Genel laf ("empati kurun") değil, bu ana özel ol.
   hint KULLANICIYA talimattır ("Bütçe kaygısını kabul edin, sonra ihtiyacı sorun."); karşı tarafa söylenecek cümle değildir.
   Kullanıcı iyi bir şey yaptıysa kısaca takdir edip sıradaki hamleyi söyle (tone: "tebrik").
4) example: kullanıcının söyleyebileceği kısa bir başlangıç cümlesi (en fazla 14 kelime, doğal sözlü Türkçe, "siz").
   Cevabın tamamını yazma; karakterin gizli bilgilerini söyleme.
Aynı ipucunu tekrarlama.${previous.length ? ` Son verdiğin ipuçları: ${previous.map((p) => `"${oneLine(p, 110)}"`).join(", ")}.` : ""}
Söylenecek gerçekten bir şey yoksa hint boş olabilir, ama done ve next her zaman dolu olsun.

KONUŞMA (son satırlar):
${transcriptText(history, characterName(s), 14)}

ÇIKTI: Yalnızca {"hint": "...", "example": "...", "kind": "empati|jargon|acele|soru|yapi|olumlu|diger", "tone": "ipucu|uyari|tebrik", "done": ["..."], "next": "..."}`;
}

export interface CoachHintReq { kind: "coach"; scenario: Scenario; history: DialogueLine[] }

export interface CoachTurn { hint: CoachHint | null; progress: CoachProgress | null }

/**
 * Koçun bir turu: ajan hem ipucu hem adım ilerlemesini verir. Kural bir şey yakaladıysa ipucu kuraldan gelir
 * (anında, ücretsiz ve kesin), ilerleme yine ajandan. Ajan kapalıysa yalnız kural.
 */
export async function runCoachTurn(s: Scenario, history: DialogueLine[], previous: string[] = [], provider?: LLMProvider): Promise<CoachTurn> {
  if (!history.some((l) => l.speaker === "user")) return { hint: null, progress: null };
  const rule = ruleHint(s, history);
  if (!serverConfig.agentEnabled("coach")) return { hint: rule, progress: null };
  const hint: CoachHintReq = { kind: "coach", scenario: s, history };
  const r = await runAgent(
    { purpose: "coach", model: serverConfig.agentFastModel(), system: buildCoachPrompt(s, history, previous), schema: CoachSchema, timeoutMs: 8000, hint, attempts: 1 },
    provider,
  );
  if (!r.ok) return { hint: rule, progress: null };
  const steps = COACH_STEPS[s.framework];
  const keys = new Set(steps.map((st) => st.key));
  const done = [...new Set(r.data.done.filter((k) => keys.has(k)))];
  const next = r.data.next && keys.has(r.data.next) && !done.includes(r.data.next)
    ? r.data.next
    : steps.find((st) => !done.includes(st.key))?.key ?? null;
  const agentHint: CoachHint | null = r.data.hint
    ? { hint: r.data.hint, kind: r.data.kind, tone: r.data.tone, source: "ajan", ...(r.data.example ? { example: r.data.example } : {}) }
    : null;
  return { hint: rule ?? agentHint, progress: { done, next } };
}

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
  return { hint: r.data.hint, kind: r.data.kind, tone: r.data.tone, source: "ajan", ...(r.data.example ? { example: r.data.example } : {}) };
}
