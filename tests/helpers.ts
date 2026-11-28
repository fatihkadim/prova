import type { Emotion, TimelineEvent, WhisperWord } from "@/lib/types";

export const w = (word: string, start: number, end: number): WhisperWord => ({ word, start, end });

/** n kelimeyi [start, end] saniye aralığına eşit yayar. */
export function spreadWords(n: number, start: number, end: number, word = "kelime"): WhisperWord[] {
  const step = (end - start) / n;
  return Array.from({ length: n }, (_, i) => w(word, start + i * step, start + (i + 1) * step - step * 0.1));
}

export function charTurn(turn: number, startMs: number, endMs: number, emotion: Emotion = "endiseli"): TimelineEvent[] {
  return [
    { t: startMs, type: "char_audio_start", turn, emotion },
    { t: endMs, type: "char_audio_end", turn, emotion },
  ];
}

export function userSpeech(startMs: number, endMs: number): TimelineEvent[] {
  return [
    { t: startMs, type: "user_speech_start" },
    { t: endMs, type: "user_speech_end" },
  ];
}

export function sine(freq: number, sampleRate: number, durationSec: number, amp = 0.5): Float32Array {
  const n = Math.round(sampleRate * durationSec);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  return out;
}
