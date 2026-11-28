// AudioWorklet: mikrofon karelerini ~20 ms'lik float32 parçalar halinde ana iş parçacığına yollar.
class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = [];
    this.target = Math.round(sampleRate * 0.02);
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) this.buf.push(ch[i]);
      if (this.buf.length >= this.target) {
        this.port.postMessage(Float32Array.from(this.buf));
        this.buf = [];
      }
    }
    return true;
  }
}
registerProcessor("pcm-capture", PcmCapture);
