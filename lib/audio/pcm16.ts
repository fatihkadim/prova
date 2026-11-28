// 48 kHz float32 → 16 kHz int16 LE (Freya WS için). Saf fonksiyonlar; AudioWorklet içinden de çağrılır.

export const TARGET_RATE = 16000;
export const CHUNK_MS = 200;

/** Kutu filtreli (ortalama) yeniden örnekleme. Tam sayı oranlarda (48k→16k) örnek sayısı tam ⅓ olur. */
export function downsample(input: Float32Array, inRate: number, outRate = TARGET_RATE): Float32Array {
  if (outRate === inRate) return input.slice();
  if (outRate > inRate) throw new Error("Yukarı örnekleme desteklenmiyor");
  const ratio = inRate / outRate;
  const outLen = Math.floor(input.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j]!;
    out[i] = end > start ? sum / (end - start) : 0;
  }
  return out;
}

/** Float32 [-1, 1] → int16 little-endian bayt dizisi. */
export function floatTo16BitPCM(input: Float32Array): ArrayBuffer {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]!));
    view.setInt16(i * 2, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
  }
  return buf;
}

/** Gelen float32 parçalarını biriktirir, her CHUNK_MS'de bir 16 kHz int16 LE parça üretir. */
export class Pcm16Chunker {
  private pending: number[] = [];
  private readonly samplesPerChunk: number;
  constructor(private readonly inRate: number, chunkMs = CHUNK_MS, private readonly outRate = TARGET_RATE) {
    this.samplesPerChunk = Math.round((outRate * chunkMs) / 1000);
  }
  push(input: Float32Array): ArrayBuffer[] {
    const ds = downsample(input, this.inRate, this.outRate);
    for (let i = 0; i < ds.length; i++) this.pending.push(ds[i]!);
    const chunks: ArrayBuffer[] = [];
    while (this.pending.length >= this.samplesPerChunk) {
      const part = this.pending.splice(0, this.samplesPerChunk);
      chunks.push(floatTo16BitPCM(Float32Array.from(part)));
    }
    return chunks;
  }
  flush(): ArrayBuffer | null {
    if (this.pending.length === 0) return null;
    const out = floatTo16BitPCM(Float32Array.from(this.pending));
    this.pending = [];
    return out;
  }
}
