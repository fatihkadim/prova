// Kameraya bakışın senaryoya göre önemi. Mülakat ve sunumda belirleyicidir; sofrada ya da galeride
// doğal sohbette ikincildir; telefonda kimse sizi görmez. Puan, karne özeti, değerlendirici ve canlı uyarı
// bu seviyeye göre davranır. İstemci ve sunucu ortak kullanır (dosya sistemi yok).
import type { Mode } from "@/lib/types";
import type { ScenarioContext } from "./contexts";

export type GazeImportance = "yok" | "dusuk" | "normal" | "yuksek";
export const GAZE_IMPORTANCE = ["yok", "dusuk", "normal", "yuksek"] as const;

/** Puandaki ağırlığı: bir yapı adımı 1 sayılır. */
export const GAZE_WEIGHT: Record<GazeImportance, number> = { yok: 0, dusuk: 0.5, normal: 1, yuksek: 2 };

export const GAZE_IMPORTANCE_LABEL: Record<GazeImportance, string> = {
  yok: "bu senaryoda değerlendirilmez",
  dusuk: "bu senaryoda az önemli",
  normal: "puana sayılır",
  yuksek: "bu senaryoda çok önemli",
};

const BY_CONTEXT: Record<ScenarioContext, GazeImportance> = {
  mulakat: "yuksek",
  saglik: "normal",
  is: "normal",
  satis: "normal",
  gundelik: "dusuk",
  pazarlik: "dusuk",
};

/** Senaryonun kendi seçimi, yoksa kanal ve bağlamdan: telefon → yok, mülakat/sunum → yüksek, sofra/pazarlık → düşük. */
export function gazeImportanceOf(s: { mode: Mode; context?: ScenarioContext; channel?: "telefon"; gazeImportance?: GazeImportance }): GazeImportance {
  if (s.gazeImportance) return s.gazeImportance;
  if (s.channel === "telefon") return "yok";
  const ctx = s.context ?? (s.mode === "zor-konusma" ? "saglik" : s.mode === "satis" ? "satis" : "mulakat");
  return BY_CONTEXT[ctx];
}
