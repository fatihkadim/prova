// Kişisel antrenör ajanı: kullanıcının geçmiş karnelerindeki örüntüleri okuyup kısa bir çalışma planı ve
// sıradaki senaryoyu önerir. Dil modeline yalnızca toplu istatistik gider (konuşma metni, alıntı gitmez).
import { z } from "zod";
import type { Scenario } from "@/lib/types";
import { serverConfig } from "@/lib/config";
import { DIFFICULTY_LABEL, MODE_LABEL } from "@/lib/labels";
import type { LLMProvider } from "@/lib/llm/client";
import { oneLine, runAgent } from "./run";
import { deterministicPlan, drillFor, weakSteps, type TrainerPlan, type TrainerStats } from "./trainer-core";

export * from "./trainer-core";

export const TrainerPlanSchema = z.object({
  headline: z.string().min(1).transform((s) => oneLine(s, 180)),
  focus: z
    .array(z.object({
      title: z.string().min(1).transform((s) => oneLine(s, 60)),
      why: z.string().transform((s) => oneLine(s, 240)),
      drill: z.string().min(1).transform((s) => oneLine(s, 260)),
    }))
    .min(1)
    .transform((f) => f.slice(0, 3)),
  encouragement: z.string().transform((s) => oneLine(s, 200)),
  nextScenarioId: z.string().max(80).nullable().catch(null),
  nextReason: z.string().transform((s) => oneLine(s, 200)).catch(""),
});

const TREND = { yukseliyor: "yükseliyor", dusuyor: "düşüyor", sabit: "sabit" } as const;

export function buildTrainerPrompt(stats: TrainerStats, scenarios: Scenario[]): string {
  const pct = (r: number) => `%${Math.round(r * 100)}`;
  return `Sen bir iletişim becerileri ANTRENÖRÜSÜN. Kullanıcının geçmiş provalarının toplu istatistiklerine bakıp ona kısa,
uygulanabilir, cesaret verici bir çalışma planı hazırlıyorsun. Türkçe yaz, "siz" diye hitap et, abartma, teşhis koyma.
Yalnızca aşağıdaki verilere dayan; veri yoksa uydurma.

PROVA SAYISI: ${stats.sessionCount} (Zor Konuşma ${stats.byMode["zor-konusma"]}, Mülakat ve Sunum ${stats.byMode.sahne}, Satış ${stats.byMode.satis})
ORTALAMA PUAN (1–5): ${stats.avgScore ?? "yok"}${stats.trend ? ` · eğilim: ${TREND[stats.trend]}` : ""}
SON PUANLAR (eskiden yeniye): ${stats.scores.slice(-8).map((s) => s.score).join(", ") || "yok"}

ADIM BAŞARISI (zayıftan güçlüye; yapıldı/kısmen/yapılmadı sayıları):
${stats.steps.map((s) => `- ${s.framework}/${s.key} ${s.label}: ${pct(s.rate)} (${s.done}/${s.partial}/${s.missed}, ${s.total} prova)`).join("\n") || "- veri yok"}

SES ÖLÇÜMLERİ: ${stats.voice
    ? `${stats.voice.sessions} sesli prova · dakikada ${stats.voice.avgWpm} kelime · dakikada ${stats.voice.avgFillersPerMin} dolgu kelimesi · prova başına ${stats.voice.avgLongPauses} uzun duraklama · toplam ${stats.voice.jargonTotal} jargon`
    : "yok (yalnızca yazılı prova)"}

SEÇİLEBİLECEK SENARYOLAR (nextScenarioId yalnızca bunlardan biri olabilir):
${scenarios.map((s) => `- ${s.id}: ${oneLine(s.title, 80)} · ${MODE_LABEL[s.mode]} · ${s.framework} · ${DIFFICULTY_LABEL[s.difficulty]} · ${stats.byScenario[s.id] ?? 0} kez prova edildi`).join("\n")}

ÖRNEK ALIŞTIRMA BİÇİMİ: ${weakSteps(stats, 1).map((w) => drillFor(w).drill).join("") || "Konuşmayı bir özet ve somut bir sonraki adımla kapatın."}

PLAN:
- headline: tek cümle; en önemli gelişim alanı ve nedeni (sayıyla).
- focus: 1–3 madde; her biri için kısa başlık (title), neden önemli olduğu (why, istatistiğe dayanarak) ve bir sonraki
  provada deneyeceği somut, tek cümlelik alıştırma (drill; örnek bir cümle kalıbı içersin).
- encouragement: güçlü yanını ya da gelişimini gösteren tek cümle.
- nextScenarioId + nextReason: zayıf adımı çalıştıracak senaryo ve neden.

ÇIKTI: Yalnızca şu JSON:
{"headline": "...", "focus": [{"title": "...", "why": "...", "drill": "..."}], "encouragement": "...", "nextScenarioId": "...", "nextReason": "..."}`;
}

export interface TrainerHint { kind: "trainer"; stats: TrainerStats; scenarios: Scenario[] }

/** Ajan planı; ajan çalışamazsa (kapalı, zaman aşımı, geçersiz) kurala dayalı plan döner. */
export async function runTrainer(stats: TrainerStats, scenarios: Scenario[], provider?: LLMProvider): Promise<TrainerPlan> {
  const fallback = deterministicPlan(stats, scenarios);
  if (stats.sessionCount === 0 || !serverConfig.agentEnabled("trainer")) return fallback;
  const hint: TrainerHint = { kind: "trainer", stats, scenarios };
  const r = await runAgent(
    { purpose: "trainer", model: serverConfig.agentModel(), system: buildTrainerPrompt(stats, scenarios), schema: TrainerPlanSchema, timeoutMs: 25_000, hint },
    provider,
  );
  if (!r.ok) return fallback;
  // Ajan listede olmayan bir senaryo önerirse kuralın önerisi kullanılır.
  const valid = r.data.nextScenarioId && scenarios.some((s) => s.id === r.data.nextScenarioId);
  return {
    ...r.data,
    nextScenarioId: valid ? r.data.nextScenarioId : fallback.nextScenarioId,
    nextReason: valid && r.data.nextReason ? r.data.nextReason : fallback.nextReason,
    source: "ajan",
  };
}

// Aynı karne kümesi için plan bir kez üretilir (her sayfa açılışında ücretli çağrı yapılmasın).
const cache = new Map<string, TrainerPlan>();
export function trainerCacheKey(owner: string, stats: TrainerStats): string {
  return `${owner}|${stats.sessionCount}|${stats.lastAt}|${stats.scores.map((s) => s.score).join("")}`;
}
export async function cachedTrainerPlan(owner: string, stats: TrainerStats, scenarios: Scenario[], provider?: LLMProvider): Promise<TrainerPlan> {
  const key = trainerCacheKey(owner, stats);
  const hit = cache.get(key);
  if (hit) return hit;
  const plan = await runTrainer(stats, scenarios, provider);
  if (plan.source === "ajan") {
    if (cache.size >= 500) cache.delete(cache.keys().next().value!);
    cache.set(key, plan);
  }
  return plan;
}
export function clearTrainerCacheForTests() {
  cache.clear();
}
