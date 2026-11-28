// Enerji tabanlı VAD: RMS eşiği + THRESHOLDS.vad.minSilenceMs (1 sn) sessizlik. Sağlayıcı VAD olayı vermezse (Freya WS) kullanılır.
// Saf sınıf: tarayıcıda AnalyserNode/AudioWorklet karelerini, testlerde sentetik kareleri alır.

import { THRESHOLDS } from "@/lib/config";

export type VadEvent = { type: "speech_start" | "speech_end"; t: number };

export interface VadOptions {
  rmsThreshold?: number;
  minSilenceMs?: number;
  /** Konuşma başlangıcı için gereken kesintisiz ses süresi (gürültü sıçramalarını eler). */
  minSpeechMs?: number;
}

export function rms(frame: Float32Array): number {
  if (frame.length === 0) return 0;
  let s = 0;
  for (let i = 0; i < frame.length; i++) s += frame[i]! * frame[i]!;
  return Math.sqrt(s / frame.length);
}

export class EnergyVAD {
  private speaking = false;
  private voicedSince: number | null = null;
  private silentSince: number | null = null;
  private readonly threshold: number;
  private readonly minSilenceMs: number;
  private readonly minSpeechMs: number;

  constructor(opts: VadOptions = {}) {
    this.threshold = opts.rmsThreshold ?? THRESHOLDS.vad.rmsThreshold;
    this.minSilenceMs = opts.minSilenceMs ?? THRESHOLDS.vad.minSilenceMs;
    this.minSpeechMs = opts.minSpeechMs ?? 60;
  }

  get isSpeaking() {
    return this.speaking;
  }

  /** Bir ses karesini işler. tMs = karenin başlangıç zamanı, durMs = kare süresi. */
  process(frame: Float32Array, tMs: number, durMs: number): VadEvent[] {
    const voiced = rms(frame) >= this.threshold;
    const events: VadEvent[] = [];
    const tEnd = tMs + durMs;
    if (voiced) {
      this.silentSince = null;
      if (this.voicedSince === null) this.voicedSince = tMs;
      if (!this.speaking && tEnd - this.voicedSince >= this.minSpeechMs) {
        this.speaking = true;
        events.push({ type: "speech_start", t: this.voicedSince });
      }
    } else {
      this.voicedSince = null;
      if (this.speaking) {
        if (this.silentSince === null) this.silentSince = tMs;
        if (tEnd - this.silentSince >= this.minSilenceMs) {
          this.speaking = false;
          events.push({ type: "speech_end", t: this.silentSince });
          this.silentSince = null;
        }
      }
    }
    return events;
  }

  reset() {
    this.speaking = false;
    this.voicedSince = null;
    this.silentSince = null;
  }
}
