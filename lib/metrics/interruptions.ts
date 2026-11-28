import type { Metrics, TimelineEvent } from "@/lib/types";
import { THRESHOLDS } from "@/lib/config";
import { characterIntervals } from "./intervals";

/** Kullanıcı konuşma başlangıcı ∈ [char_start + 300 ms, char_end] → araya girme. */
export function computeInterruptions(
  timeline: TimelineEvent[],
  toleranceMs: number = THRESHOLDS.interruptionToleranceMs,
): NonNullable<Metrics["interruptions"]> {
  const chars = characterIntervals(timeline);
  const items: { at: number; overlapSec: number }[] = [];
  for (const ev of timeline) {
    if (ev.type !== "user_speech_start") continue;
    const hit = chars.find((c) => ev.t >= c.start + toleranceMs && ev.t <= c.end);
    if (hit) items.push({ at: ev.t / 1000, overlapSec: Math.round((hit.end - ev.t) / 10) / 100 });
  }
  return { count: items.length, items };
}
