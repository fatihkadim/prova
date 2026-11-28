import type { DialogueLine, WhisperWord } from "@/lib/types";

/** Kullanıcı cümlesinin kayıttaki zaman aralığı (saniye). */
export interface UserSegment { start: number; end: number }

const PAD = 0.3;

/**
 * Her kullanıcı satırı için kayıttaki konuşma aralığını bulur.
 * Satırın `t` değeri cümlenin bittiği an (ms); aralık bir önceki satırdan bu ana kadardır.
 * Whisper kelimeleri varsa aralık ilk ve son kelimeye daraltılır, yoksa satır aralığı kullanılır.
 * Kullanıcı satırı olmayan indekslerde null döner.
 */
export function userSegments(dialogue: DialogueLine[], words: WhisperWord[]): (UserSegment | null)[] {
  return dialogue.map((line, i) => {
    if (line.speaker !== "user") return null;
    const from = i > 0 ? dialogue[i - 1]!.t / 1000 : 0;
    const to = line.t / 1000;
    if (to <= from) return null;
    const inside = words.filter((w) => w.start >= from - PAD && w.start <= to + PAD);
    if (inside.length === 0) return { start: from, end: to + PAD };
    return {
      start: Math.max(0, inside[0]!.start - PAD),
      end: Math.max(...inside.map((w) => w.end)) + PAD,
    };
  });
}
