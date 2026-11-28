import type { TimelineEvent, WhisperWord } from "@/lib/types";
import { groupWordsIntoTurns } from "./intervals";

/** Konuşma süresi = kullanıcı turlarının (ilk kelime başı → son kelime sonu) toplamı, saniye. */
export function speakingTimeSec(words: WhisperWord[], timeline: TimelineEvent[]): number {
  let total = 0;
  for (const t of groupWordsIntoTurns(words, timeline)) {
    const first = t[0];
    const last = t[t.length - 1];
    if (first && last) total += Math.max(0, last.end - first.start);
  }
  return total;
}

export function computeWpm(words: WhisperWord[], timeline: TimelineEvent[]): { wpm: number; speakingTimeSec: number } {
  const sec = speakingTimeSec(words, timeline);
  if (sec <= 0 || words.length === 0) return { wpm: 0, speakingTimeSec: sec };
  return { wpm: Math.round(words.length / (sec / 60)), speakingTimeSec: sec };
}

export function wpmLabel(wpm: number, range: { min: number; max: number }): "yavas" | "ideal" | "hizli" {
  if (wpm < range.min) return "yavas";
  if (wpm > range.max) return "hizli";
  return "ideal";
}
