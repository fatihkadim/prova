import type { Metrics, TimelineEvent, WhisperWord } from "@/lib/types";
import { EMOTIONAL_EMOTIONS, THRESHOLDS } from "@/lib/config";
import { characterIntervals } from "./intervals";

export type SilenceLabel = "acele" | "iyi" | "uzun";

/**
 * Sessizliğe dayanma: duygusal (agliyor/uzgun/sokta) karakter turu bittikten sonra
 * ilk kullanıcı kelimesine kadar geçen süre.
 */
export function computeSilenceTolerance(
  words: WhisperWord[],
  timeline: TimelineEvent[],
): NonNullable<Metrics["silenceTolerance"]> {
  const sorted = [...words].sort((a, b) => a.start - b.start);
  const items: { turn: number; waitSec: number }[] = [];
  for (const c of characterIntervals(timeline)) {
    if (!(EMOTIONAL_EMOTIONS as readonly string[]).includes(c.emotion)) continue;
    const endSec = c.end / 1000;
    const next = sorted.find((w) => w.start >= endSec);
    if (!next) continue;
    items.push({ turn: c.turn, waitSec: Math.round((next.start - endSec) * 100) / 100 });
  }
  const avgSec = items.length
    ? Math.round((items.reduce((s, i) => s + i.waitSec, 0) / items.length) * 100) / 100
    : 0;
  return { afterEmotionalTurns: items, avgSec };
}

/**
 * < 2 sn → acele; 2–8 sn → iyi; > 8 sn → uzun.
 * Açık karar: spesifikasyon 6–8 sn aralığını tanımlamıyor, "iyi" sayıldı.
 */
export function silenceLabel(waitSec: number): SilenceLabel {
  if (waitSec < THRESHOLDS.silence.rushedBelowSec) return "acele";
  if (waitSec > THRESHOLDS.silence.longAboveSec) return "uzun";
  return "iyi";
}
