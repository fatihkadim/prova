// Mikrofondan ham float32 kareleri alır (AudioWorklet). Freya WS (pcm16) ve yerel VAD buradan beslenir.

export interface MicFrameSource {
  ctx: AudioContext;
  source: MediaStreamAudioSourceNode;
  stop(): Promise<void>;
}

export async function startMicFrames(
  stream: MediaStream,
  onFrame: (frame: Float32Array, sampleRate: number) => void,
): Promise<MicFrameSource> {
  const ctx = new AudioContext();
  // Geri sayımdan sonra (kullanıcı hareketi dışında) oluşan bağlam askıda başlayabilir; askıdaki bağlam kare üretmez.
  await ctx.resume().catch(() => undefined);
  await ctx.audioWorklet.addModule("/worklets/pcm-capture.js");
  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "pcm-capture");
  node.port.onmessage = (e: MessageEvent<Float32Array>) => onFrame(e.data, ctx.sampleRate);
  source.connect(node);
  // Worklet'in çalışması için grafiğin hedefe bağlı olması gerekir; ses çıkışı sessizdir.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  node.connect(mute).connect(ctx.destination);
  return {
    ctx,
    source,
    async stop() {
      node.port.onmessage = null;
      source.disconnect();
      node.disconnect();
      await ctx.close();
    },
  };
}
