// Klip + TTS kuyruğu. char_audio_start/end olaylarını timeline'a yazar; barge-in'de sesi kısıp durdurur.
import type { ClipId, Emotion } from "@/lib/types";

export interface PlayerHooks {
  onStart(turn: number, emotion: Emotion): void;
  onEnd(turn: number, emotion: Emotion): void;
  /** Karakterin konuşma sesi (TTS) gerçekten duyulmaya başladı — gecikme ölçümü için. */
  onVoiceStart?(turn: number): void;
}

export class CharacterPlayer {
  private current: HTMLAudioElement | null = null;
  private currentTurn: number | null = null;
  private cancelled = false;

  /** clipBase: karakterin sesine ait klip klasörü, ör. "/clips/zeynep". */
  constructor(private readonly hooks: PlayerHooks, private readonly clipBase = "/clips") {}

  get isPlaying() {
    return this.current !== null;
  }
  get playingTurn() {
    return this.currentTurn;
  }

  private clipUrl(clip: ClipId) {
    return `${this.clipBase}/${clip}.mp3`;
  }

  /** Bekleme klibi (ör. "hmm"): timeline'a yazılmaz, cevap hazırlanırken sessizliği doldurur. */
  async playFiller(clip: ClipId) {
    await this.playUrl(this.clipUrl(clip), 0.6).catch(() => undefined);
  }

  /**
   * Klip (varsa) TTS sesi hazırlanırken çalar; ses hazır olunca hemen arkasından konuşma gelir.
   * tts bir Promise olabilir: istek klip çalarken sürer, böylece klip gecikmeyi gizler.
   * TTS yoksa (hepsi düştü / çalınamadı) yalnızca klip çalar; metin ekranda gösterilir.
   * Dönüş: konuşma sesi çalındı mı.
   */
  async playTurn(turn: number, emotion: Emotion, clip: ClipId | null, tts: string | null | Promise<string | null>): Promise<boolean> {
    this.cancelled = false;
    this.currentTurn = turn;
    this.hooks.onStart(turn, emotion);
    let played = false;
    try {
      if (clip) await this.playUrl(this.clipUrl(clip), 0.9).catch(() => undefined);
      const url = await tts;
      if (url && !this.cancelled) {
        await this.playUrl(url, 1, () => this.hooks.onVoiceStart?.(turn));
        played = true;
      }
    } catch {
      played = false; // akış koptu ya da tarayıcı çalamadı → metin ekranda
    } finally {
      this.hooks.onEnd(turn, emotion);
      this.currentTurn = null;
    }
    return played;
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

  private playUrl(url: string, volume: number, onPlaying?: () => void): Promise<void> {
    return new Promise((resolve, reject) => {
      const a = new Audio(url);
      a.volume = volume;
      this.current = a;
      if (onPlaying) a.addEventListener("playing", onPlaying, { once: true });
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
