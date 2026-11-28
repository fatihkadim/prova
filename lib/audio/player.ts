// Klip + TTS kuyruğu. char_audio_start/end olaylarını timeline'a yazar; barge-in'de sesi kısıp durdurur.
import type { ClipId, Emotion } from "@/lib/types";

export interface PlayerHooks {
  onStart(turn: number, emotion: Emotion): void;
  onEnd(turn: number, emotion: Emotion): void;
}

export class CharacterPlayer {
  private current: HTMLAudioElement | null = null;
  private currentTurn: number | null = null;
  private cancelled = false;

  constructor(private readonly hooks: PlayerHooks) {}

  get isPlaying() {
    return this.current !== null;
  }
  get playingTurn() {
    return this.currentTurn;
  }

  /** Bekleme klibi (ör. "hmm"): timeline'a yazılmaz, gecikmeyi gizler. */
  async playFiller(clip: ClipId) {
    await this.playUrl(`/clips/${clip}.mp3`, 0.6).catch(() => undefined);
  }

  /**
   * Önce klip (varsa), sonra TTS sesi. Klip+ses tek bir karakter turu sayılır.
   * TTS yoksa (hepsi düştü) yalnızca klip çalar; metin ekranda gösterilir.
   */
  async playTurn(turn: number, emotion: Emotion, clip: ClipId | null, ttsUrl: string | null) {
    this.cancelled = false;
    this.currentTurn = turn;
    this.hooks.onStart(turn, emotion);
    try {
      if (clip) await this.playUrl(`/clips/${clip}.mp3`, 0.9).catch(() => undefined);
      if (ttsUrl && !this.cancelled) await this.playUrl(ttsUrl, 1);
    } finally {
      this.hooks.onEnd(turn, emotion);
      this.currentTurn = null;
    }
  }

  /** Barge-in: kullanıcı karakterin sözünü kesti → sesi hızla kıs ve durdur. */
  bargeIn() {
    this.cancelled = true;
    const a = this.current;
    if (!a) return;
    const fade = setInterval(() => {
      a.volume = Math.max(0, a.volume - 0.25);
      if (a.volume === 0) {
        clearInterval(fade);
        a.pause();
        a.dispatchEvent(new Event("ended"));
      }
    }, 40);
  }

  private playUrl(url: string, volume: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const a = new Audio(url);
      a.volume = volume;
      this.current = a;
      const done = () => {
        if (this.current === a) this.current = null;
        resolve();
      };
      a.addEventListener("ended", done, { once: true });
      a.addEventListener("error", () => {
        if (this.current === a) this.current = null;
        reject(new Error(`Ses çalınamadı: ${url}`));
      }, { once: true });
      a.play().catch((e: unknown) => {
        if (this.current === a) this.current = null;
        reject(e instanceof Error ? e : new Error(String(e)));
      });
    });
  }
}
