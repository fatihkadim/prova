import type { DialogueLine, Metrics } from "@/lib/types";
import { gazeLevel } from "@/lib/metrics/gaze";

export function mmss(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** "[mm:ss] Kullanıcı/Karakter: metin" */
export function formatDialogue(dialogue: DialogueLine[], characterLabel = "Karakter"): string {
  return dialogue
    .map((l) => `[${mmss(l.t)}] ${l.speaker === "user" ? "Kullanıcı" : characterLabel}: ${l.text}`)
    .join("\n");
}

/** Değerlendiriciye göz teması kuralı: kamera açıksa sonuca göre yorumda ele alınması zorunlu. */
export function gazeRule(metrics: Pick<Metrics, "gaze">): string {
  const g = metrics.gaze;
  if (!g) return "";
  const importance = g.importance ?? "normal";
  if (importance === "yok") return "\nGÖZ TEMASI: Bu senaryoda göz teması değerlendirilmez (telefon görüşmesi); metrics.gaze'e hiç değinme.";
  const pct = Math.round(g.atCameraRatio * 100);
  const level = gazeLevel(g.atCameraRatio);
  const what = {
    yuksek: {
      zayif: "ZAYIF ve bu senaryoda ÇOK ÖNEMLİ (mülakat/sunum): summary'nin ilk eksiği olarak MUTLAKA söyle, strengths'e koyma.",
      orta: "ORTA ve bu senaryoda ÇOK ÖNEMLİ: summary'de geliştirilmesi gerektiğini MUTLAKA belirt.",
      iyi: "İYİ ve bu senaryoda çok önemli: strengths'e göz temasını ekle.",
    },
    normal: {
      zayif: "ZAYIF: summary'de göz temasının az olduğunu MUTLAKA bir cümleyle söyle ve strengths'e koyma.",
      orta: "ORTA: summary'de göz temasının geliştirilebileceğini kısaca belirt.",
      iyi: "İYİ: strengths'e göz temasını ekleyebilirsin.",
    },
    dusuk: {
      zayif: "ZAYIF ama bu senaryoda AZ ÖNEMLİ (doğal, yüz yüze sohbet): en fazla yarım cümleyle değin, ana eksik yapma.",
      orta: "ORTA ve bu senaryoda az önemli: değinmene gerek yok.",
      iyi: "İYİ ve bu senaryoda az önemli: değinmene gerek yok.",
    },
  }[importance][level];
  return `
GÖZ TEMASI: Kullanıcı kamerayla konuştu; konuşurken zamanın %${pct}'inde kameraya baktı (metrics.gaze). Bu ${what}`;
}
