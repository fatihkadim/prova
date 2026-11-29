// Karnenin üç ana fikri (iyi yapılan, en önemli eksik, denenecek cümle): çerçeveden bağımsız.
import type { Evaluation, Metrics, StepStatus } from "@/lib/types";
import { gazeLevel } from "@/lib/metrics/gaze";
import type { GazeImportance } from "@/lib/scenarios/gaze-importance";

const GAZE_GAP_WHY: Record<GazeImportance, string> = {
  yok: "",
  dusuk: "Bu sohbette belirleyici değil ama arada karşınızdakine bakmak ilgiyi gösterir.",
  normal: "Karşınızdakiyle göz teması kurmak güven verir; cümle sonlarında kameraya dönün.",
  yuksek: "Mülakat ve sunumda göz teması güvenin en güçlü işaretlerinden biridir; özellikle cevabınızın ana cümlelerinde kameraya bakın.",
};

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

/**
 * Karnenin üç ana fikri: ölçümle değil değerlendirmenin kendi cümleleriyle. Eksik veri varsa o madde atlanır.
 * Göz teması (kamera açıksa) senaryodaki önemine göre: zayıfsa "en önemli eksik" olabilir — hiç yapılmamış adım
 * hep önce gelir; mülakatta kısmen yapılmış adımların önüne, sağlık/iş/satışta arkasına geçer; sofra ve pazarlıkta
 * yalnızca başka eksik yoksa çıkar; telefonda hiç çıkmaz. İyiyse ve başka güçlü yön yoksa "iyi yaptığınız" olur.
 */
export function highlightsOf(e: Evaluation, metrics?: Pick<Metrics, "gaze">): { good: string | null; gap: { label: string; comment: string } | null; tryLine: { better: string; why: string } | null } {
  const steps = stepsOf(e);
  const done = steps.find((s) => s.status === "yapildi");
  const skipped = steps.find((s) => s.status === "yapilmadi");
  const partial = steps.find((s) => s.status === "kismen");
  const importance = metrics?.gaze?.importance ?? "normal";
  const ratio = importance === "yok" ? undefined : metrics?.gaze?.atCameraRatio;
  const level = ratio === undefined ? null : gazeLevel(ratio);
  const pct = ratio === undefined ? 0 : Math.round(ratio * 100);
  const gazeGap = level === "zayif"
    ? { label: "Göz teması", comment: `Konuşurken zamanın yalnızca %${pct}'inde kameraya baktınız. ${GAZE_GAP_WHY[importance]}` }
    : null;
  const good = e.strengths[0]
    ?? (done ? `${done.label}: ${done.comment}` : null)
    ?? (level === "iyi" ? `Konuşurken zamanın %${pct}'inde kameraya bakarak iyi göz teması kurdunuz.` : null);
  const partialGap = partial ? { label: partial.label, comment: partial.comment } : null;
  const s = e.suggestions[0];
  return {
    good,
    gap: skipped ? { label: skipped.label, comment: skipped.comment }
      : importance === "yuksek" ? gazeGap ?? partialGap
      : partialGap ?? gazeGap,
    tryLine: s?.better ? { better: s.better, why: s.why } : null,
  };
}
