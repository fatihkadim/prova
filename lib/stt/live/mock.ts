// Mock canlı STT: mikrofonda yerel VAD çalışır, her konuşma sonunda sıradaki hazır cümleyi `final` olarak verir.
// E2E-2 (sahte mikrofon) ve internetsiz prova için. `failAfterMs` ile bağlantı kopması simüle edilir (E2E-4).
import { EnergyVAD } from "@/lib/audio/vad";
import { startMicFrames, type MicFrameSource } from "@/lib/audio/mic-frames";
import { LiveSTTBase } from "./provider";

export const MOCK_SCRIPT = [
  "Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı?",
  "Babanızın durumu hakkında size ne anlatıldı?",
  "Iıı, size üzücü bir haber vermem gerekiyor. Babanız bu gece kendi başına yeterince nefes alamadı, şu an bir makine nefes almasına yardım ediyor.",
  "Bunu duymak çok zor, biliyorum. Buradayım.",
  "Doktorumuz saat beşte sizinle görüşecek. Aklınıza takılan bir şey var mı?",
];

export class MockLiveSTT extends LiveSTTBase {
  name = "mock" as const;
  private mic: MicFrameSource | null = null;
  private vad = new EnergyVAD({ rmsThreshold: 0.01 });
  private i = 0;
  private failTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly opts: { script?: string[]; failAfterMs?: number } = {}, now?: () => number) {
    super(now);
  }

  async start(stream: MediaStream) {
    const script = this.opts.script ?? MOCK_SCRIPT;
    if (this.opts.failAfterMs !== undefined) {
      this.failTimer = setTimeout(() => this.emitError(new Error("Mock: canlı STT bağlantısı koptu")), this.opts.failAfterMs);
    }
    this.mic = await startMicFrames(stream, (frame, rate) => {
      for (const ev of this.vad.process(frame, this.now(), (frame.length / rate) * 1000)) {
        this.emitSpeech(ev.type, ev.t);
        if (ev.type === "speech_end" && this.i < script.length) {
          const text = script[this.i++]!;
          setTimeout(() => this.emitText("final", text), 100);
        }
      }
    });
  }

  /** Testlerden ya da "konuşmayı simüle et" butonundan elle tur tetikler. */
  simulateTurn(text?: string) {
    const script = this.opts.script ?? MOCK_SCRIPT;
    const t = text ?? script[this.i++ % script.length]!;
    this.emitSpeech("speech_start");
    this.emitSpeech("speech_end");
    this.emitText("final", t);
  }

  async stop() {
    if (this.failTimer) clearTimeout(this.failTimer);
    await this.mic?.stop();
    this.mic = null;
  }
}
