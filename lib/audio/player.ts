// Karakter sesi (TTS). char_audio_start/end olaylarını timeline'a yazar.
// Araya girme üç adımda: kullanıcı konuşmaya başlayınca ses kısılır (duck), sürerse bekletilir (hold),
// gerçek konuşma doğrulanınca durur (bargeIn); yankı/gürültü çıkarsa kaldığı yerden devam eder (resume).
import type { ClipId, Emotion } from "@/lib/types";

export interface PlayerHooks {
  onStart(turn: number, emotion: Emotion): void;
  onEnd(turn: number, emotion: Emotion): void;
  /** Karakterin konuşma sesi (TTS) gerçekten duyulmaya başladı — gecikme ölçümü için. */
  onVoiceStart?(turn: number): void;
  /** Her ses öğesi çalmadan önce: sesi başka yere yönlendirmek için (telefon botu → arayana giden akış). */
  onElement?(a: HTMLAudioElement): void;
}

export class CharacterPlayer {
  private current: HTMLAudioElement | null = null;
  private currentTurn: number | null = null;
  private cancelled = false;
  /** dispose() sonrası hiçbir ses çalınmaz (sayfadan çıkıldı). */
  private disposed = false;
  private baseVolume = 1;
  private fadeTimer: ReturnType<typeof setInterval> | null = null;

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

  /**
   * Konuşma sesi hazır olunca çalar. clip verilirse önce o çalar (varsayılan akışta verilmiyor:
   * hazır "hmm"/iç çekme klipleri cümleden kopuk ve yapay duyuluyordu).
   * Dönüş: konuşma sesi çalındı mı.
   */
  async playTurn(turn: number, emotion: Emotion, clip: ClipId | null, tts: string | null | Promise<string | null>): Promise<boolean> {
    if (this.disposed) return false;
    this.cancelled = false;
    this.currentTurn = turn;
    this.hooks.onStart(turn, emotion);
    let played = false;
    try {
      if (clip) await this.playUrl(this.clipUrl(clip), 0.9).catch(() => undefined);
      const url = await tts;
      if (url && !this.cancelled && !this.disposed) {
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

  /** Sesi hedef seviyeye yumuşakça götürür (~120 ms). */
  private fadeTo(a: HTMLAudioElement, target: number, then?: () => void) {
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    this.fadeTimer = setInterval(() => {
      const step = 0.25 * this.baseVolume;
      a.volume = a.volume > target ? Math.max(target, a.volume - step) : Math.min(target, a.volume + step);
      if (Math.abs(a.volume - target) < 0.001) {
        if (this.fadeTimer) clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        then?.();
      }
    }, 30);
  }

  /** Kullanıcı konuşmaya başladı (henüz doğrulanmadı): insan gibi sesini kıs, konuşmayı kesme. */
  duck() {
    const a = this.current;
    if (a) this.fadeTo(a, 0.15 * this.baseVolume);
  }

  /** Kullanıcı konuşmayı sürdürüyor: cümlenin ortasında dur ve dinle (doğrulanana kadar bekler). */
  hold() {
    const a = this.current;
    if (a && !a.paused) this.fadeTo(a, 0, () => a.pause());
  }

  /** Yankı ya da gürültüymüş: kaldığı yerden normal seste devam et. */
  resume() {
    const a = this.current;
    if (!a || this.cancelled) return;
    if (a.paused) void a.play().catch(() => undefined);
    this.fadeTo(a, this.baseVolume);
  }

  /** Barge-in: kullanıcı karakterin sözünü kesti → sesi hızla kıs ve durdur. */
  bargeIn() {
    this.cancelled = true;
    const a = this.current;
    if (!a) return;
    this.fadeTo(a, 0, () => {
      a.pause();
      a.dispatchEvent(new Event("ended"));
    });
  }

  /** Sayfadan çıkıldı: çalan sesi hemen keser, yolda gelen sesler de çalınmaz. */
  dispose() {
    this.disposed = true;
    this.cancelled = true;
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    this.fadeTimer = null;
    const a = this.current;
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
      a.dispatchEvent(new Event("ended"));
    }
  }

  private playUrl(url: string, volume: number, onPlaying?: () => void): Promise<void> {
    return new Promise((resolve, reject) => {
      const a = new Audio(url);
      a.volume = volume;
      this.baseVolume = volume;
      this.current = a;
      this.hooks.onElement?.(a);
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
