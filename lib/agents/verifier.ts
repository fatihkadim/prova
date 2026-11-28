// Kanıt denetçisi: değerlendiricinin karnesini transkriptle karşılaştıran ikinci, bağımsız ajan.
// 1) Kodla: "yapıldı" denmiş ama alıntısı transkriptte bulunamayan adımlar.
// 2) Ajanla: durumu kanıta göre abartılı ya da eksik verilmiş adımlar, bağlamından koparılmış alıntılar.
// Sorun varsa değerlendirici geri bildirimle karneyi bir kez yeniden yazar; kalan sorunlar doğrudan düzeltilir.
import { z } from "zod";
import type { DialogueLine, Evaluation, ReviewCorrection, Scenario, StepStatus } from "@/lib/types";
import { serverConfig } from "@/lib/config";
import { STATUS_LABEL, characterRole } from "@/lib/labels";
import { characterName } from "@/lib/scenarios";
import type { LLMProvider } from "@/lib/llm/client";
import { oneLine, runAgent, transcriptText } from "./run";

export type Section = ReviewCorrection["section"];
const SECTIONS: Section[] = ["spikes", "sales", "star"];

export interface ReviewIssue {
  section: Section;
  key: string;
  problem: "kanitsiz" | "abartili" | "eksik" | "baglam";
  suggestedStatus: StepStatus;
  reason: string;
}

const StatusSchema = z.enum(["yapildi", "kismen", "yapilmadi"]);

export const VerifierSchema = z.object({
  issues: z
    .array(
      z.object({
        section: z.enum(["spikes", "sales", "star"]),
        key: z.string().max(20),
        problem: z.enum(["kanitsiz", "abartili", "eksik", "baglam"]),
        suggestedStatus: StatusSchema,
        reason: z.string().transform((r) => oneLine(r, 220)),
      }),
    )
    .catch([])
    .transform((a) => a.slice(0, 12)),
});

interface StepView { section: Section; key: string; label: string; status: StepStatus; quotes: { quote: string; found: boolean | undefined }[] }

/** Karnedeki kanıtlı adımları tek biçimde listeler (SPIKES, satış, STAR). */
export function stepsOf(ev: Evaluation): StepView[] {
  const out: StepView[] = [];
  for (const s of ev.spikes ?? []) out.push({ section: "spikes", key: s.key, label: s.label, status: s.status, quotes: s.evidence.map((e) => ({ quote: e.quote, found: e.evidenceFound })) });
  for (const s of ev.sales ?? []) out.push({ section: "sales", key: s.key, label: s.label, status: s.status, quotes: s.evidence.map((e) => ({ quote: e.quote, found: e.evidenceFound })) });
  for (const s of ev.star ?? []) out.push({ section: "star", key: s.key, label: `STAR ${s.key}`, status: s.present, quotes: s.evidence.map((e) => ({ quote: e.quote, found: e.evidenceFound })) });
  return out;
}

/** Kodla bulunan sorunlar: yapıldı/kısmen denmiş ama doğrulanmış alıntısı olmayan adımlar. */
export function deterministicIssues(ev: Evaluation): ReviewIssue[] {
  return stepsOf(ev)
    .filter((s) => s.status !== "yapilmadi" && !s.quotes.some((q) => q.found === true))
    .map((s) => ({
      section: s.section, key: s.key, problem: "kanitsiz" as const, suggestedStatus: "yapilmadi" as const,
      reason: s.quotes.length ? "Verilen alıntı kullanıcının sözlerinde bulunamadı." : "Bu adım için kullanıcının sözlerinden alıntı verilmedi.",
    }));
}

export function buildVerifierPrompt(s: Scenario, dialogue: DialogueLine[], ev: Evaluation): string {
  const steps = stepsOf(ev);
  return `Sen bağımsız bir KANIT DENETÇİSİSİN. Başka bir yapay zekâ, aşağıdaki iletişim provasını değerlendirip bir karne yazdı.
Görevin: karnedeki her adımın durumunun, kullanıcının GERÇEKTEN söyledikleriyle desteklenip desteklenmediğini denetlemek.
Kullanıcıyı yeniden değerlendirme; yalnızca karnedeki açık hataları bul. Emin olmadığın şeyi sorun olarak yazma.

SENARYO: ${s.title} (${s.framework}). Kullanıcının rolü: ${oneLine(s.learnerRole, 200)}
KARŞIDAKİ: ${characterName(s)}${s.character ? `, ${characterRole(s)}` : ""}

TRANSKRİPT (yalnızca "Kullanıcı" satırları kanıt olabilir):
${transcriptText(dialogue, characterName(s), 200)}

KARNEDEKİ ADIMLAR:
${steps.map((st) => `- ${st.section}/${st.key} (${st.label}): ${STATUS_LABEL[st.status]} · alıntılar: ${st.quotes.length ? st.quotes.map((q) => `"${oneLine(q.quote, 160)}"${q.found === false ? " [transkriptte bulunamadı]" : ""}`).join("; ") : "yok"}`).join("\n")}

SORUN TÜRLERİ:
- "abartili": durum, kullanıcının sözlerinin desteklediğinden yüksek (ör. yalnızca selam verdi ama "ortamı hazırlama: yapıldı").
- "eksik": kullanıcı adımı açıkça yaptığı hâlde düşük verilmiş (transkriptteki satır numarasını gerekçede belirt).
- "baglam": alıntı karakterin sözü, bağlamından koparılmış ya da adımla ilgisiz.
- "kanitsiz": "yapıldı/kısmen" denmiş ama transkriptte hiçbir destek yok.
Her sorun için önerdiğin doğru durumu (suggestedStatus) ve kısa Türkçe gerekçeyi yaz. Sorun yoksa boş liste ver.

ÇIKTI: Yalnızca şu JSON:
{"issues": [{"section": "spikes", "key": "E", "problem": "abartili", "suggestedStatus": "kismen", "reason": "..."}]}`;
}

export interface VerifierHint { kind: "verifier"; scenario: Scenario; dialogue: DialogueLine[]; evaluation: Evaluation }

/** Ajan denetimi. null = denetlenemedi (kapalı, zaman aşımı, geçersiz cevap). */
export async function runVerifier(s: Scenario, dialogue: DialogueLine[], ev: Evaluation, provider?: LLMProvider): Promise<ReviewIssue[] | null> {
  if (!serverConfig.agentEnabled("verifier")) return null;
  const steps = stepsOf(ev);
  if (steps.length === 0) return [];
  const hint: VerifierHint = { kind: "verifier", scenario: s, dialogue, evaluation: ev };
  const r = await runAgent(
    { purpose: "verifier", model: serverConfig.agentModel(), system: buildVerifierPrompt(s, dialogue, ev), schema: VerifierSchema, timeoutMs: 30_000, hint },
    provider,
  );
  if (!r.ok) return null;
  // Karnede olmayan adımlar ve durumu zaten aynı olan "düzeltmeler" atılır.
  return r.data.issues.filter((i) => steps.some((st) => st.section === i.section && st.key === i.key && st.status !== i.suggestedStatus));
}

/** Değerlendiriciye geri gönderilen denetçi notu (yeniden yazma turu). */
export function feedbackSection(issues: ReviewIssue[]): string {
  return `

KANIT DENETÇİSİNİN GERİ BİLDİRİMİ (karneyi buna göre yeniden yaz):
${issues.map((i) => `- ${i.section}/${i.key}: ${i.reason} (önerilen durum: ${STATUS_LABEL[i.suggestedStatus]})`).join("\n")}
Kanıt alıntılarını kullanıcının sözlerinden BİREBİR kopyala. Destek yoksa adımı "yapılmadı" olarak işaretle.
Denetçiye katılmıyorsan durumu koruyabilirsin, ama yalnızca transkriptte açık bir dayanak varsa.`;
}

function statusOf(ev: Evaluation, section: Section, key: string): StepStatus | undefined {
  return stepsOf(ev).find((s) => s.section === section && s.key === key)?.status;
}

/** Sorunları karneye doğrudan uygular: durum değişir, yoruma denetçi notu eklenir. */
export function applyIssues(ev: Evaluation, issues: ReviewIssue[]): { evaluation: Evaluation; corrections: ReviewCorrection[] } {
  const corrections: ReviewCorrection[] = [];
  const pick = (section: Section, key: string) => issues.find((i) => i.section === section && i.key === key);
  const note = (comment: string, reason: string) => `${comment}${comment ? " " : ""}(Kanıt denetimi: ${reason})`;
  const fix = <T extends { key: string; comment: string }>(section: Section, items: T[] | undefined, get: (t: T) => StepStatus, set: (t: T, s: StepStatus) => T) =>
    items?.map((it) => {
      const i = pick(section, it.key);
      if (!i || get(it) === i.suggestedStatus) return it;
      corrections.push({ section, key: it.key, from: get(it), to: i.suggestedStatus, reason: i.reason });
      return { ...set(it, i.suggestedStatus), comment: note(it.comment, i.reason) };
    });
  const evaluation: Evaluation = {
    ...ev,
    spikes: fix("spikes", ev.spikes, (t) => t.status, (t, s) => ({ ...t, status: s })),
    sales: fix("sales", ev.sales, (t) => t.status, (t, s) => ({ ...t, status: s })),
    star: fix("star", ev.star, (t) => t.present, (t, s) => ({ ...t, present: s })),
  };
  return { evaluation, corrections };
}

/** Yeniden yazma turunda değerlendiricinin değiştirdiği adımlar (denetçinin gerekçesiyle). */
export function revisionDiff(before: Evaluation, after: Evaluation, issues: ReviewIssue[]): ReviewCorrection[] {
  const out: ReviewCorrection[] = [];
  for (const section of SECTIONS) {
    for (const st of stepsOf(after).filter((x) => x.section === section)) {
      const prev = statusOf(before, section, st.key);
      if (prev && prev !== st.status) {
        const i = issues.find((x) => x.section === section && x.key === st.key);
        out.push({ section, key: st.key, from: prev, to: st.status, reason: i?.reason ?? "Değerlendirici denetçi geri bildirimiyle yeniden yazdı." });
      }
    }
  }
  return out;
}
