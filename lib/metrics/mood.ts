import type { CharacterTurnLog, Metrics, TimelineEvent } from "@/lib/types";

/**
 * Her karakter turunun mood değeri char_audio_start zamanıyla eşleşir (saniye).
 * Ses yoksa (yazılı mod / TTS düştü) turun kendi t değeri kullanılır.
 */
export function computeMoodCurve(turns: CharacterTurnLog[], timeline: TimelineEvent[]): Metrics["moodCurve"] {
  const starts = new Map<number, number>();
  for (const ev of timeline) {
    if (ev.type === "char_audio_start" && !starts.has(ev.turn)) starts.set(ev.turn, ev.t);
  }
  return turns
    .map((tr) => ({ t: (starts.get(tr.turn) ?? tr.t) / 1000, mood: tr.mood }))
    .sort((a, b) => a.t - b.t);
}
