import type { Metrics, TimelineEvent } from "@/lib/types";
import { THRESHOLDS } from "@/lib/config";
import { userSpeechIntervals, inAny } from "./intervals";

/** Kullanıcı konuşurken kameraya bakılan örneklerin oranı. Örnek yoksa undefined. */
export function computeGaze(timeline: TimelineEvent[]): Metrics["gaze"] {
  const speech = userSpeechIntervals(timeline);
  let total = 0;
  let at = 0;
  for (const ev of timeline) {
    if (ev.type !== "gaze" || !inAny(ev.t, speech)) continue;
    total++;
    if (ev.atCamera) at++;
  }
  if (total === 0) return undefined;
  return { atCameraRatio: Math.round((at / total) * 100) / 100 };
}

export type GazeLevel = "iyi" | "orta" | "zayif";

/** Göz teması oranının seviyesi: puan, karne özeti ve değerlendirici aynı eşikleri kullanır. */
export function gazeLevel(ratio: number): GazeLevel {
  if (ratio >= THRESHOLDS.gazeGoodFrom) return "iyi";
  if (ratio >= THRESHOLDS.gazeWarnBelow) return "orta";
  return "zayif";
}
