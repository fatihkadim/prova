// whisper-1 düşerse: canlı STT metninden tur bazlı yaklaşık kelime zamanları (proje.md 13).
// Her kullanıcı satırının kelimeleri, o satırdan hemen önce biten VAD konuşma aralığına eşit dağıtılır.
import type { DialogueLine, TimelineEvent, WhisperWord } from "@/lib/types";
import { userSpeechIntervals } from "./intervals";

export function approxWordsFromDialogue(dialogue: DialogueLine[], timeline: TimelineEvent[]): WhisperWord[] {
  const speech = userSpeechIntervals(timeline);
  const out: WhisperWord[] = [];
  for (const line of dialogue) {
    if (line.speaker !== "user") continue;
    const tokens = line.text.split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const iv = [...speech].reverse().find((s) => s.start <= line.t) ?? { start: Math.max(0, line.t - tokens.length * 400), end: line.t };
    const dur = Math.max(200, iv.end - iv.start) / 1000;
    const step = dur / tokens.length;
    tokens.forEach((w, i) => {
      const start = iv.start / 1000 + i * step;
      out.push({ word: w, start: round(start), end: round(start + step * 0.9) });
    });
  }
  return out;
}

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}
