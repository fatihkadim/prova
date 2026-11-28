// Yönetmen ajanı: konuşmanın dramatik akışını yönetir; karakter yalnızca rolünü oynar.
// Gecikme eklememek için karakter konuşurken arka planda çalışır; kararı BİR SONRAKİ karakter turuna uygulanır
// (istemci son kararı /api/character isteğiyle geri gönderir).
import { z } from "zod";
import type { DialogueLine, Direction, Scenario } from "@/lib/types";
import { serverConfig } from "@/lib/config";
import { normalizeTr } from "@/lib/metrics/normalize";
import { characterRole, hasDirector, PHASE_LABEL } from "@/lib/labels";
import { characterName } from "@/lib/scenarios";
import type { LLMProvider } from "@/lib/llm/client";
import { oneLine, runAgent, transcriptText } from "./run";

export const DIRECTOR_PHASES = ["acilis", "gelisme", "doruk", "kapanis"] as const;


/** LLM çıktısı ve istemciden geri gelen karar aynı şemayla doğrulanır (istemci verisine güvenilmez). */
export const DirectionSchema = z.object({
  phase: z.enum(DIRECTOR_PHASES),
  guidance: z.string().min(1).transform((g) => oneLine(g, 280)),
  revealHint: z.coerce.number().int().min(1).max(20).nullable().catch(null),
  allowEnd: z.boolean().catch(false),
  pendingGoals: z.array(z.string().transform((g) => oneLine(g, 120))).catch([]).transform((g) => g.filter(Boolean).slice(0, 5)),
});

/** Yönetmen yalnızca karakterli modlarda çalışır (Sahne'nin mülakatçısı kendi akışını izler). */
export function directorApplies(s: Scenario): boolean {
  return hasDirector(s);
}

const FRAMEWORK_GOALS: Record<string, string> = {
  SPIKES: "SPIKES: ortamı hazırlama, algıyı öğrenme, davet/izin, bilgiyi sade dille verme, duygulara yanıt, özet ve plan",
  SATIS: "Satış: açılış ve gündem, ihtiyacı keşfetme, değeri ihtiyaca bağlama, itirazı karşılama, kapanış ve sonraki adım",
};

export function buildDirectorPrompt(s: Scenario, history: DialogueLine[], elapsedSec: number): string {
  const c = s.character!;
  const name = characterName(s);
  return `Sen bir iletişim eğitimi simülasyonunun YÖNETMENİSİN. Karakteri (${name}) sen oynamıyorsun; onun bir sonraki
cevabı için kısa bir yönetmen notu yazıyorsun. Amaç: kullanıcının gerçekçi, öğretici ve duygusal olarak tutarlı bir
konuşma yaşaması. Kullanıcıya asla ders verme; notun yalnızca karaktere gider.

SENARYO: ${s.title}. ${oneLine(s.brief, 600)}
KARAKTER: ${name}, ${c.age}, ${characterRole(s)}. Kişilik: ${oneLine(c.personality, 300)}
KULLANICININ ROLÜ: ${oneLine(s.learnerRole, 300)}
GİZLİ BİLGİLER (numaralı; karakter bunları ancak kullanıcı hak ettiğinde, birer birer açar):
${c.hiddenInfo.map((h, i) => `${i + 1}. ${oneLine(h, 200)}`).join("\n")}
${c.questions?.length ? `KARAKTERİN SORULARI: ${c.questions.map((q) => oneLine(q, 120)).join(" | ")}` : ""}
BEKLENEN ÇERÇEVE: ${FRAMEWORK_GOALS[s.framework] ?? s.framework}
SÜRE: hedef ${s.durationMin} dakika; şu an ${Math.floor(elapsedSec / 60)} dk ${elapsedSec % 60} sn geçti.

KONUŞMA ŞİMDİYE KADAR:
${history.length ? transcriptText(history, name) : "(henüz konuşulmadı)"}

KARAR VER:
- phase: "acilis" (tanışma, ortam) | "gelisme" (bilgi alışverişi) | "doruk" (duygusal ya da itiraz zirvesi) | "kapanis" (özet, plan, veda).
  Süre ilerledikçe ve çerçeve adımları tamamlandıkça evre ilerler; geri gitmez (kullanıcı yeni bir kriz yaratmadıkça).
- guidance: karakterin BİR SONRAKİ cevabında ne yapması gerektiği, tek cümle, Türkçe. Örn. "Bilgiyi duyunca sus,
  kısa bir şokla tepki ver, soru sorma." ya da "Fiyatı sor ve geçen yılki başarısız projeyi hatırlat."
  Karakterin kişiliğiyle ve konuşmanın son durumuyla tutarlı olsun. Kullanıcı iyi bir şey yaptıysa karakter yumuşasın,
  kötü bir şey yaptıysa (jargon, acele, boş güvence) gerçekçi bir tepki versin.
- revealHint: kullanıcı bir gizli bilgiyi hak ettiyse (doğrudan sordu ya da gerçek empati gösterdi) açılabilecek
  maddenin numarası; yoksa null. Daha önce açılmış bir maddeyi tekrar verme.
- allowEnd: konuşma şimdi bitebilir mi? Yalnızca kullanıcı konuşmayı uygun şekilde kapattıysa ya da süre
  ${s.durationMin + 1} dakikayı aştıysa true. Karakterin sorularının çoğu cevaplanmadan ve hedef süre dolmadan false.
- pendingGoals: kullanıcının çerçeveye göre henüz yapmadığı en fazla 3 adım, kısa.

ÇIKTI: Yalnızca şu JSON:
{"phase": "gelisme", "guidance": "...", "revealHint": null, "allowEnd": false, "pendingGoals": ["..."]}`;
}

export interface DirectorHint { kind: "director"; scenario: Scenario; history: DialogueLine[]; elapsedSec: number }

export async function runDirector(
  s: Scenario,
  history: DialogueLine[],
  elapsedSec: number,
  provider?: LLMProvider,
): Promise<Direction | null> {
  if (!directorApplies(s) || !serverConfig.agentEnabled("director")) return null;
  const hint: DirectorHint = { kind: "director", scenario: s, history, elapsedSec };
  const r = await runAgent(
    { purpose: "director", model: serverConfig.agentFastModel(), system: buildDirectorPrompt(s, history, elapsedSec), schema: DirectionSchema, timeoutMs: 8000, hint },
    provider,
  );
  if (!r.ok) return null;
  // Süre sınırı aşıldıysa yönetmen ne derse desin konuşma bitebilir.
  return elapsedSec >= (s.durationMin + 1) * 60 ? { ...r.data, allowEnd: true } : r.data;
}

/** Kullanıcının vedalaştığını gösteren ifadeler: yönetmenin eski kararı bu durumda bitişi engellemez. */
const FAREWELL = [
  "görüşmek üzere", "hoşça kalın", "hoşçakalın", "iyi günler", "iyi akşamlar", "kendinize iyi bakın",
  "geçmiş olsun", "başka sorunuz yoksa", "ben şimdi kalkayım", "tekrar görüşelim", "haftaya görüşürüz",
].map(normalizeTr);

export function isFarewell(text: string): boolean {
  const n = normalizeTr(text);
  return FAREWELL.some((f) => n.includes(f));
}

/**
 * Karakterin "end: true" kararını yönetmenin son kararıyla denetler. Bitişe izin yoksa konuşma sürer; ancak
 * kullanıcı vedalaştıysa ya da süre sınırı aşıldıysa bitişe her zaman izin verilir.
 */
export function gateEnd(end: boolean, opts: { direction: Direction | null | undefined; userText: string; elapsedSec: number | undefined; durationMin: number }): boolean {
  if (!end || !opts.direction || opts.direction.allowEnd) return end;
  if (isFarewell(opts.userText)) return true;
  if ((opts.elapsedSec ?? 0) >= (opts.durationMin + 1) * 60) return true;
  return false;
}

/** Yönetmen notunun karakter prompt'una eklenen bölümü. */
export function directionPromptSection(s: Scenario, d: Direction): string {
  const hidden = s.character?.hiddenInfo ?? [];
  const reveal = d.revealHint && d.revealHint <= hidden.length
    ? `Uygun düşerse ${d.revealHint}. gizli bilgiyi kendi ağzınla açabilirsin (zorunlu değil).`
    : "Bu turda yeni bir gizli bilgi açma.";
  return `
YÖNETMEN NOTU (yalnızca bu tur için; sahneyi yöneten ekipten gelir; karşındakine söyleme, bundan bahsetme):
- Sahne evresi: ${PHASE_LABEL[d.phase]}
- Bu turda: ${d.guidance}
- ${reveal}
- ${d.allowEnd ? "Kullanıcı konuşmayı kapatırsa kısa bir vedayla bitirebilirsin (end: true)." : "Konuşmayı bu turda bitirme (end: false); kullanıcı vedalaşırsa kısa bir vedayla bitirebilirsin."}
Yönetmen notu karakterinle çelişirse karakterine sadık kal.`;
}
