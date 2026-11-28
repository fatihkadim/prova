// Eğitmen asistanı: eğitmen bir karneyi onaylarken geri bildirim taslağı, dikkat bayrakları ve adım önerileri hazırlar.
// Karar her zaman eğitmenindir: asistan hiçbir şeyi kendisi kaydetmez; eğitmen taslağı düzenler, önerileri tek tek uygular.
import { z } from "zod";
import type { Evaluation, Scenario, Session, StepStatus } from "@/lib/types";
import { serverConfig } from "@/lib/config";
import { STATUS_LABEL, characterRole, mmssFromSec } from "@/lib/labels";
import { characterName } from "@/lib/scenarios";
import { isUnsupported } from "@/lib/evidence";
import type { SessionSummary } from "@/lib/storage";
import type { LLMProvider } from "@/lib/llm/client";
import { oneLine, runAgent, transcriptText } from "./run";
import { stepsOf } from "./verifier";

export interface AssistFlag { label: string; detail: string; severity: "dikkat" | "bilgi"; source: "kural" | "ajan" }
export interface StepSuggestion { section: "spikes" | "sales"; key: string; label: string; from: StepStatus; to: StepStatus; reason: string }
export interface AssistResult { noteDraft: string; flags: AssistFlag[]; suggestions: StepSuggestion[]; source: "ajan" | "kural" }

/** Eğitmen panelindeki listede gösterilen hızlı bayraklar: yalnızca liste özetinden (şifre çözülmez). */
export function listFlags(s: SessionSummary): string[] {
  const out: string[] = [];
  if (s.score !== null && s.score <= 2) out.push("Düşük puan");
  if (s.durationSec > 0 && s.durationSec < 90) out.push("Çok kısa");
  if (s.durationSec === 0) out.push("Konuşma yok");
  return out;
}

/** Eğitmenin karnesiyle (düzeltmeler dahil) değerlendirme. */
function effective(s: Session): Evaluation {
  return { ...s.evaluation, ...(s.instructor?.edits ?? {}) } as Evaluation;
}

/** Karnenin kendisinden çıkan, dil modeli gerektirmeyen bayraklar. */
export function ruleFlags(s: Session): AssistFlag[] {
  const ev = effective(s);
  const flags: AssistFlag[] = [];
  const unsupported = [...(ev.spikes ?? []), ...(ev.sales ?? [])].filter((st) => st.status !== "yapilmadi" && isUnsupported(st));
  if (unsupported.length) flags.push({ label: "Doğrulanamayan kanıt", detail: `${unsupported.map((x) => x.label).join(", ")}: alıntı transkriptte bulunamadı; bu adımlara bakın.`, severity: "dikkat", source: "kural" });
  const corrections = ev.review?.corrections ?? [];
  if (corrections.length) flags.push({ label: "Kanıt denetçisi düzeltti", detail: `${corrections.length} adım ikinci yapay zekâ denetiminde değiştirildi.`, severity: "bilgi", source: "kural" });
  if (ev.review && !ev.review.verified) flags.push({ label: "Denetim yapılamadı", detail: "Karne ikinci bir denetimden geçmedi; adımları transkriptle karşılaştırın.", severity: "dikkat", source: "kural" });
  const userTurns = s.dialogue.filter((l) => l.speaker === "user").length;
  if (userTurns < 3) flags.push({ label: "Çok kısa konuşma", detail: `Kullanıcı yalnızca ${userTurns} kez konuştu; karne güvenilir olmayabilir.`, severity: "dikkat", source: "kural" });
  const jargon = s.metrics?.jargon?.length ?? 0;
  if (jargon >= 3) flags.push({ label: "Yoğun jargon", detail: `${jargon} tıbbi terim kullanıldı.`, severity: "bilgi", source: "kural" });
  const interrupts = s.metrics?.interruptions?.count ?? 0;
  if (interrupts >= 3) flags.push({ label: "Sık araya girme", detail: `Karşıdakinin sözü ${interrupts} kez kesildi.`, severity: "bilgi", source: "kural" });
  if (s.metrics?.approximate) flags.push({ label: "Yaklaşık ölçüm", detail: "Ses ölçümleri yaklaşık hesaplandı; hız ve dolgu sayıları kesin değil.", severity: "bilgi", source: "kural" });
  return flags;
}

export const AssistSchema = z.object({
  noteDraft: z.string().transform((s) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, 1200)).pipe(z.string().min(20)),
  flags: z
    .array(z.object({ label: z.string().transform((s) => oneLine(s, 50)), detail: z.string().transform((s) => oneLine(s, 220)), severity: z.enum(["dikkat", "bilgi"]).catch("bilgi") }))
    .catch([])
    .transform((f) => f.filter((x) => x.label).slice(0, 4)),
  suggestions: z
    .array(z.object({ section: z.enum(["spikes", "sales"]), key: z.string().max(20), suggestedStatus: z.enum(["yapildi", "kismen", "yapilmadi"]), reason: z.string().transform((s) => oneLine(s, 220)) }))
    .catch([])
    .transform((x) => x.slice(0, 6)),
});

export function buildAssistPrompt(scenario: Scenario, s: Session): string {
  const ev = effective(s);
  const steps = stepsOf(ev).filter((x) => x.section !== "star");
  const m = s.metrics;
  return `Sen bir iletişim eğitmeninin ASİSTANISIN. Eğitmen bir öğrencinin prova karnesini onaylamak üzere. Görevin:
1) noteDraft: eğitmenin öğrenciye yazacağı geri bildirim notunun TASLAĞI. Türkçe, "siz" diye hitap, 4–6 cümle:
   önce somut bir güçlü yan (transkriptten), sonra en önemli 1–2 gelişim alanı ve bir sonraki provada deneyeceği
   tek bir somut cümle önerisi. Abartma, yargılama, teşhis koyma. Karnede olmayan bir şey uydurma.
2) flags: eğitmenin dikkat etmesi gereken en fazla 4 durum (ör. karnenin transkriptle çeliştiği yer, öğrencinin
   karşısındakini yanlış bilgilendirmesi, etik açıdan sorunlu bir ifade). Yoksa boş liste.
3) suggestions: transkripte göre durumu açıkça yanlış görünen adımlar için öneri (yalnızca aşağıdaki adımlar).
   Emin değilsen öneri yapma. Eğitmen her öneriyi kendisi onaylayacak.

SENARYO: ${scenario.title} (${scenario.framework}). Öğrencinin rolü: ${oneLine(scenario.learnerRole, 200)}
KARŞIDAKİ: ${characterName(scenario)}${scenario.character ? `, ${characterRole(scenario)}` : ""}

TRANSKRİPT:
${transcriptText(s.dialogue, characterName(scenario), 200)}

KARNE ADIMLARI:
${steps.map((st) => `- ${st.section}/${st.key} ${st.label}: ${STATUS_LABEL[st.status]}`).join("\n") || "- (adım yok)"}
KARNE ÖZETİ: ${oneLine(ev.summary ?? "", 600)}
GÜÇLÜ YANLAR (karne): ${(ev.strengths ?? []).map((x) => oneLine(x, 160)).join(" | ") || "yok"}
ÖLÇÜMLER: ${m?.measured ? `dakikada ${m.wpm} kelime, dakikada ${m.fillers?.perMin ?? 0} dolgu, ${m.longPauses?.count ?? 0} uzun duraklama` : "ses ölçümü yok"}; süre ${mmssFromSec(Math.round((s.dialogue.at(-1)?.t ?? 0) / 1000))}

ÇIKTI: Yalnızca şu JSON:
{"noteDraft": "...", "flags": [{"label": "...", "detail": "...", "severity": "dikkat"}], "suggestions": [{"section": "spikes", "key": "E", "suggestedStatus": "kismen", "reason": "..."}]}`;
}

export interface AssistHint { kind: "assistant"; scenario: Scenario; session: Session }

/** Kurala dayalı yedek taslak (ajan kapalıysa / çalışamazsa). */
export function fallbackNote(s: Session): string {
  const ev = effective(s);
  const done = stepsOf(ev).filter((x) => x.status === "yapildi").map((x) => x.label);
  const missing = stepsOf(ev).filter((x) => x.status === "yapilmadi").map((x) => x.label);
  return [
    done.length ? `${done.slice(0, 2).join(" ve ")} adımlarında iyi iş çıkardınız.` : "Provayı tamamladığınız için teşekkürler.",
    missing.length ? `Bir sonraki provada özellikle ${missing.slice(0, 2).join(" ve ").toLocaleLowerCase("tr-TR")} adımına odaklanın.` : "Adımların hepsini uyguladınız; şimdi daha zor bir senaryo deneyebilirsiniz.",
    ev.suggestions?.[0] ? `Örneğin “${oneLine(ev.suggestions[0].original, 120)}” yerine “${oneLine(ev.suggestions[0].better, 160)}” diyebilirsiniz.` : "",
  ].filter(Boolean).join(" ");
}

export async function runAssistant(scenario: Scenario, s: Session, provider?: LLMProvider): Promise<AssistResult> {
  const rules = ruleFlags(s);
  const fallback: AssistResult = { noteDraft: fallbackNote(s), flags: rules, suggestions: [], source: "kural" };
  if (!serverConfig.agentEnabled("assistant") || s.dialogue.length === 0) return fallback;
  const hint: AssistHint = { kind: "assistant", scenario, session: s };
  const r = await runAgent(
    { purpose: "assistant", model: serverConfig.agentModel(), system: buildAssistPrompt(scenario, s), schema: AssistSchema, timeoutMs: 45_000, hint },
    provider,
  );
  if (!r.ok) return fallback;
  const steps = stepsOf(effective(s));
  const suggestions: StepSuggestion[] = [];
  for (const x of r.data.suggestions) {
    const st = steps.find((y) => y.section === x.section && y.key === x.key);
    if (!st || st.status === x.suggestedStatus || suggestions.some((y) => y.key === x.key && y.section === x.section)) continue;
    suggestions.push({ section: x.section, key: x.key, label: st.label, from: st.status, to: x.suggestedStatus, reason: x.reason });
  }
  return {
    noteDraft: r.data.noteDraft,
    flags: [...rules, ...r.data.flags.map((f) => ({ ...f, source: "ajan" as const }))],
    suggestions,
    source: "ajan",
  };
}
