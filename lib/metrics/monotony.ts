import type { Metrics, TimelineEvent } from "@/lib/types";
import { THRESHOLDS } from "@/lib/config";
import { userSpeechIntervals, inAny } from "./intervals";

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Perde örneklerinin semiton standart sapması: 12·log2(hz/medyan). */
export function semitoneStd(hz: number[]): number {
  const valid = hz.filter((h) => Number.isFinite(h) && h > 0);
  if (valid.length === 0) return 0;
  const med = median(valid);
  const st = valid.map((h) => 12 * Math.log2(h / med));
  const mean = st.reduce((a, b) => a + b, 0) / st.length;
  return Math.sqrt(st.reduce((a, b) => a + (b - mean) ** 2, 0) / st.length);
}

export function monotonyLabel(std: number): "monoton" | "dengeli" | "canli" {
  if (std < THRESHOLDS.monotony.monotoneBelow) return "monoton";
  if (std > THRESHOLDS.monotony.livelyAbove) return "canli";
  return "dengeli";
}

/**
 * Kullanıcı konuşurken alınan pitch örnekleri (null'lar atılır).
 * VAD olayı hiç yoksa bütün örnekler kullanılır. Yetersiz örnekte undefined.
 */
export function computeMonotony(timeline: TimelineEvent[]): Metrics["monotony"] {
  const speech = userSpeechIntervals(timeline);
  const samples: number[] = [];
  for (const ev of timeline) {
    if (ev.type !== "pitch" || ev.hz === null) continue;
    if (speech.length && !inAny(ev.t, speech)) continue;
    samples.push(ev.hz);
  }
  if (samples.length < THRESHOLDS.monotony.minSamples) return undefined;
  const std = Math.round(semitoneStd(samples) * 100) / 100;
  return { semitoneStd: std, label: monotonyLabel(std) };
}
