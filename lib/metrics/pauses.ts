import type { Metrics, TimelineEvent, WhisperWord } from "@/lib/types";
import { THRESHOLDS } from "@/lib/config";
import { groupWordsIntoTurns } from "./intervals";

const EPS = 1e-9;

/** Aynı turda ardışık iki kelime arası boşluk > eşik → uzun duraklama. Turlar arası sayılmaz. */
export function computeLongPauses(
  words: WhisperWord[],
  timeline: TimelineEvent[],
  thresholdSec: number = THRESHOLDS.longPauseSec,
): Metrics["longPauses"] {
  const items: { at: number; durSec: number }[] = [];
  for (const turn of groupWordsIntoTurns(words, timeline)) {
    for (let i = 1; i < turn.length; i++) {
      const prev = turn[i - 1]!;
      const cur = turn[i]!;
      const gap = cur.start - prev.end;
      if (gap > thresholdSec + EPS) items.push({ at: round2(prev.end), durSec: round2(gap) });
    }
  }
  return { count: items.length, items };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
