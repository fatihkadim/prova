// Canlı STT arayüzü (tarayıcı tarafı) — proje.md 8.2.

export type LiveSTTName = "freya-ws" | "openai-realtime" | "gemini-live" | "mock";

type SpeechCb = (tMs: number) => void;
type TextCb = (text: string, tMs: number) => void;
type ErrCb = (e: Error) => void;

export interface LiveSTTProvider {
  name: LiveSTTName;
  start(stream: MediaStream): Promise<void>;
  stop(): Promise<void>;
  on(ev: "speech_start" | "speech_end", cb: SpeechCb): void;
  on(ev: "partial" | "final", cb: TextCb): void;
  on(ev: "error", cb: ErrCb): void;
}

/** Ortak olay yayıcı. Alt sınıflar emit* metodlarını çağırır. */
export abstract class LiveSTTBase implements LiveSTTProvider {
  abstract name: LiveSTTName;
  private speech: Record<"speech_start" | "speech_end", SpeechCb[]> = { speech_start: [], speech_end: [] };
  private text: Record<"partial" | "final", TextCb[]> = { partial: [], final: [] };
  private errors: ErrCb[] = [];

  /** Olay zamanları için saat (SessionTimeline.now ile değiştirilir). */
  constructor(protected readonly now: () => number = () => Math.round(performance.now())) {}

  abstract start(stream: MediaStream): Promise<void>;
  abstract stop(): Promise<void>;

  on(ev: "speech_start" | "speech_end", cb: SpeechCb): void;
  on(ev: "partial" | "final", cb: TextCb): void;
  on(ev: "error", cb: ErrCb): void;
  on(ev: string, cb: SpeechCb | TextCb | ErrCb): void {
    if (ev === "speech_start" || ev === "speech_end") this.speech[ev].push(cb as SpeechCb);
    else if (ev === "partial" || ev === "final") this.text[ev].push(cb as TextCb);
    else if (ev === "error") this.errors.push(cb as ErrCb);
  }

  protected emitSpeech(ev: "speech_start" | "speech_end", t = this.now()) {
    this.speech[ev].forEach((cb) => cb(t));
  }
  protected emitText(ev: "partial" | "final", text: string, t = this.now()) {
    this.text[ev].forEach((cb) => cb(text, t));
  }
  protected emitError(e: Error) {
    this.errors.forEach((cb) => cb(e));
  }
}
