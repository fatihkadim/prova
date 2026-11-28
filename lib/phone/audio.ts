// Telefon botunun ses yolu (tarayıcıda, Web Audio):
//   arayanın sesi (SIP uzak akışı) → STT ve kayıt için temiz bir kopya
//   karakterin sesi (TTS <audio>) → telefona giden akış (SIP'e verilen MediaStream)
// İsteğe bağlı "dinlet": iki taraf da bu bilgisayarın hoparlöründen çalar (jüri demosu).
// İki yön ayrı akışlarda olduğu için karakterin sesi STT'ye hiç karışmaz: hoparlör yankısı sorunu yok.

export class PhoneAudio {
  readonly ctx: AudioContext;
  /** Telefona giden ses (karakter). SIP answer({ mediaStream }) buna verilir. */
  private readonly out: MediaStreamAudioDestinationNode;
  private readonly monitor: GainNode;
  private remoteSrc: MediaStreamAudioSourceNode | null = null;
  private remoteSink: HTMLAudioElement | null = null;
  private monitorOn = false;

  constructor() {
    this.ctx = new AudioContext();
    this.out = this.ctx.createMediaStreamDestination();
    this.monitor = this.ctx.createGain();
    this.monitor.gain.value = 0;
    this.monitor.connect(this.ctx.destination);
  }

  /** Kullanıcı hareketiyle (düğme) çağrılmalı: tarayıcı askıdaki bağlamı ancak böyle açar. */
  async resume() {
    if (this.ctx.state !== "running") await this.ctx.resume();
  }

  get outgoingStream(): MediaStream {
    return this.out.stream;
  }

  setMonitor(on: boolean) {
    this.monitorOn = on;
    this.monitor.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05);
  }

  get monitoring() {
    return this.monitorOn;
  }

  /**
   * Arayanın sesini bağlar; STT ve kayıt için Web Audio'dan geçmiş bir akış döner.
   * Chrome'da uzak WebRTC akışı Web Audio'ya ancak bir <audio> öğesine de bağlıysa akar: sessiz bir öğeye bağlanır.
   */
  attachRemote(remote: MediaStream): MediaStream {
    this.detachRemote();
    const sink = new Audio();
    sink.muted = true;
    sink.srcObject = remote;
    void sink.play().catch(() => undefined);
    this.remoteSink = sink;
    const src = this.ctx.createMediaStreamSource(remote);
    this.remoteSrc = src;
    const forStt = this.ctx.createMediaStreamDestination();
    src.connect(forStt);
    src.connect(this.monitor);
    return forStt.stream;
  }

  detachRemote() {
    this.remoteSrc?.disconnect();
    this.remoteSrc = null;
    if (this.remoteSink) {
      this.remoteSink.pause();
      this.remoteSink.srcObject = null;
      this.remoteSink = null;
    }
  }

  /** Karakterin <audio> öğesini telefona yönlendirir (öğe artık doğrudan hoparlörden çalmaz). */
  routeElement(a: HTMLAudioElement) {
    try {
      const node = this.ctx.createMediaElementSource(a);
      node.connect(this.out);
      node.connect(this.monitor);
    } catch {
      // Aynı öğe ikinci kez bağlanamaz; oyuncu her cümle için yeni öğe açtığı için olmaz.
    }
  }

  async close() {
    this.detachRemote();
    await this.ctx.close().catch(() => undefined);
  }
}
