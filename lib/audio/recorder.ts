// MediaRecorder sarmalayıcı: yalnızca mikrofon, echoCancellation açık. Başlangıç anı = t0.

export async function getMicStream(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
  });
}

export class SessionRecorder {
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];

  constructor(private readonly stream: MediaStream) {}

  /** Kaydı başlatır; çağıran bu anda SessionTimeline.reset() yapmalıdır. */
  start() {
    const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
    this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.rec.start(1000);
  }

  stop(): Promise<Blob> {
    return new Promise((resolve) => {
      const rec = this.rec;
      if (!rec || rec.state === "inactive") return resolve(new Blob(this.chunks, { type: "audio/webm" }));
      rec.onstop = () => resolve(new Blob(this.chunks, { type: "audio/webm" }));
      rec.stop();
    });
  }
}
