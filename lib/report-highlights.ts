// Karnenin üç ana fikri (iyi yapılan, en önemli eksik, denenecek cümle): çerçeveden bağımsız.
import type { Evaluation, StepStatus } from "@/lib/types";

const STAR_LABEL = { S: "Durum", T: "Görev", A: "Kendi eyleminiz", R: "Sonuç" } as const;

interface Step { label: string; status: StepStatus; comment: string }

/** Çerçeveden bağımsız adım listesi (SPIKES, satış, STAR, sunum). */
export function stepsOf(e: Evaluation): Step[] {
  if (e.spikes) return e.spikes;
  if (e.sales) return e.sales;
  if (e.star) return e.star.map((s) => ({ label: STAR_LABEL[s.key], status: s.present, comment: s.comment }));
  if (e.structure) {
    const st = e.structure;
    return [
      { label: "Giriş", status: st.intro, comment: st.comment },
      { label: "Gelişme", status: st.body, comment: st.comment },
      { label: "Sonuç", status: st.conclusion, comment: st.comment },
    ];
  }
  return [];
}

/** Karnenin üç ana fikri: ölçümle değil değerlendirmenin kendi cümleleriyle. Eksik veri varsa o madde atlanır. */
export function highlightsOf(e: Evaluation): { good: string | null; gap: { label: string; comment: string } | null; tryLine: { better: string; why: string } | null } {
  const steps = stepsOf(e);
  const done = steps.find((s) => s.status === "yapildi");
  const missing = steps.find((s) => s.status === "yapilmadi") ?? steps.find((s) => s.status === "kismen") ?? null;
  const good = e.strengths[0] ?? (done ? `${done.label}: ${done.comment}` : null);
  const s = e.suggestions[0];
  return {
    good,
    gap: missing ? { label: missing.label, comment: missing.comment } : null,
    tryLine: s?.better ? { better: s.better, why: s.why } : null,
  };
}
