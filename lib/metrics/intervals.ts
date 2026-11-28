import type { TimelineEvent, WhisperWord, Emotion } from "@/lib/types";

export interface Interval { start: number; end: number } // ms

/** Karakterin ses aralıkları (char_audio_start/end tur numarasıyla eşleştirilir). */
export function characterIntervals(timeline: TimelineEvent[]): (Interval & { turn: number; emotion: Emotion })[] {
  const out: (Interval & { turn: number; emotion: Emotion })[] = [];
  const open = new Map<number, { t: number; emotion: Emotion }>();
  for (const ev of timeline) {
    if (ev.type === "char_audio_start") open.set(ev.turn, { t: ev.t, emotion: ev.emotion });
    else if (ev.type === "char_audio_end") {
      const s = open.get(ev.turn);
      if (s) {
        out.push({ start: s.t, end: ev.t, turn: ev.turn, emotion: s.emotion });
        open.delete(ev.turn);
      }
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Kullanıcı konuşma aralıkları (VAD olayları). Kapanmamış başlangıç son olaya kadar uzar. */
export function userSpeechIntervals(timeline: TimelineEvent[]): Interval[] {
  const out: Interval[] = [];
  let start: number | null = null;
  let lastT = 0;
  for (const ev of timeline) {
    lastT = Math.max(lastT, ev.t);
    if (ev.type === "user_speech_start" && start === null) start = ev.t;
    else if (ev.type === "user_speech_end" && start !== null) {
      out.push({ start, end: ev.t });
      start = null;
    }
  }
  if (start !== null) out.push({ start, end: Math.max(lastT, start) });
  return out;
}

export function inAny(tMs: number, intervals: Interval[]): boolean {
  return intervals.some((i) => tMs >= i.start && tMs <= i.end);
}

/**
 * Kullanıcı kelimelerini turlara ayırır: iki kelime arasında karakter konuştuysa yeni tur başlar.
 * Böylece turlar arası boşluklar duraklama sayılmaz ve karakterin konuşma süresi hıza girmez.
 */
export function groupWordsIntoTurns(words: WhisperWord[], timeline: TimelineEvent[]): WhisperWord[][] {
  const chars = characterIntervals(timeline);
  const sorted = [...words].sort((a, b) => a.start - b.start);
  const turns: WhisperWord[][] = [];
  let current: WhisperWord[] = [];
  for (const w of sorted) {
    const prev = current[current.length - 1];
    if (prev) {
      const gapStart = prev.end * 1000;
      const gapEnd = w.start * 1000;
      const charBetween = chars.some((c) => c.start < gapEnd && c.end > gapStart);
      if (charBetween) {
        turns.push(current);
        current = [];
      }
    }
    current.push(w);
  }
  if (current.length) turns.push(current);
  return turns;
}
