// Freya WS canlı STT (tarayıcı). Tarayıcı ASLA doğrudan Freya'ya bağlanmaz: ws://localhost:WS_PROXY_PORT.
// VAD yerel (lib/audio/vad.ts), tur metni FreyaTurnAssembler ile birleştirilir.
import { EnergyVAD } from "@/lib/audio/vad";
import { Pcm16Chunker, TARGET_RATE } from "@/lib/audio/pcm16";
import { startMicFrames, type MicFrameSource } from "@/lib/audio/mic-frames";
import { FreyaTurnAssembler, parseFreyaMessage } from "./freya-turn";
import { LiveSTTBase } from "./provider";

export interface FreyaWsOptions { proxyUrl: string; settleMs: number; maxReconnects?: number }

export class FreyaWsSTT extends LiveSTTBase {
  name = "freya-ws" as const;
  private ws: WebSocket | null = null;
  private mic: MicFrameSource | null = null;
  private chunker: Pcm16Chunker | null = null;
  private vad = new EnergyVAD();
  private assembler: FreyaTurnAssembler;
  private reconnects = 0;
  private stopped = false;

  constructor(private readonly opts: FreyaWsOptions, now?: () => number) {
    super(now);
    this.assembler = new FreyaTurnAssembler(opts.settleMs, (text) => this.emitText("final", text));
  }

  async start(stream: MediaStream) {
    this.stopped = false;
    this.connect();
    this.mic = await startMicFrames(stream, (frame, rate) => {
      this.chunker ??= new Pcm16Chunker(rate);
      const durMs = (frame.length / rate) * 1000;
      for (const ev of this.vad.process(frame, this.now(), durMs)) {
        if (ev.type === "speech_start") {
          this.assembler.speechStart();
          this.emitSpeech("speech_start", ev.t);
        } else {
          this.assembler.speechEnd();
          this.emitSpeech("speech_end", ev.t);
        }
      }
      for (const chunk of this.chunker.push(frame)) {
        if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(chunk);
      }
    });
  }

  private connect() {
    const ws = new WebSocket(this.opts.proxyUrl);
    ws.binaryType = "arraybuffer";
    ws.onopen = () => ws.send(JSON.stringify({ type: "config", sample_rate: TARGET_RATE }));
    ws.onmessage = (e) => {
      if (typeof e.data !== "string") return;
      const m = parseFreyaMessage(e.data);
      if (!m) return;
      if (m.type === "error") return this.emitError(new Error(`Freya: ${m.message}`));
      this.assembler.message(m);
      if (m.type === "partial") this.emitText("partial", this.assembler.current());
    };
    ws.onclose = () => {
      if (this.stopped) return;
      if (this.reconnects < (this.opts.maxReconnects ?? 2)) {
        this.reconnects++;
        this.connect();
      } else {
        this.emitError(new Error("Freya WS bağlantısı koptu"));
      }
    };
    this.ws = ws;
  }

  async stop() {
    this.stopped = true;
    if (this.ws?.readyState === WebSocket.OPEN) {
      const rest = this.chunker?.flush();
      if (rest) this.ws.send(rest);
      this.ws.send(JSON.stringify({ type: "eof" }));
      this.ws.close();
    }
    await this.mic?.stop();
    this.mic = null;
  }
}
