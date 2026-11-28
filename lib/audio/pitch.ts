// Perde (F0) tahmini: otokorelasyon. Saf fonksiyon + tarayıcı örnekleyici (~20 Hz).

export function detectPitch(buf: Float32Array, sampleRate: number, minHz = 70, maxHz = 400): number | null {
  const n = buf.length;
  let energy = 0;
  for (let i = 0; i < n; i++) energy += buf[i]! * buf[i]!;
  if (Math.sqrt(energy / n) < 0.01) return null; // sessizlik

  const minLag = Math.floor(sampleRate / maxHz);
  const maxLag = Math.min(n - 1, Math.floor(sampleRate / minHz));
  const corrs = new Float64Array(maxLag + 2);
  let best = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i + lag < n; i++) sum += buf[i]! * buf[i + lag]!;
    corrs[lag] = sum / (n - lag);
    if (corrs[lag]! > best) best = corrs[lag]!;
  }
  if (best < (energy / n) * 0.3) return null;
  // Periyodun katları (2T, 3T…) da neredeyse aynı yükseklikte tepe verir ve (n − lag) normalizasyonu
  // onları hafifçe öne geçirebilir → alt harmonik hatası (220 Hz → 73 Hz). En büyüğe yakın İLK yerel tepe seçilir.
  let bestLag = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const c = corrs[lag]!;
    const isPeak = c >= (corrs[lag - 1] ?? -Infinity) && c >= (corrs[lag + 1] ?? -Infinity);
    if (isPeak && c >= best * 0.85) { bestLag = lag; break; }
  }
  if (bestLag <= 0) return null;
  best = corrs[bestLag]!;
  // Parabolik iç değerleme ile alt-örnek hassasiyeti
  const corr = (lag: number) => {
    let s = 0;
    for (let i = 0; i + lag < n; i++) s += buf[i]! * buf[i + lag]!;
    return s / (n - lag);
  };
  const y0 = corr(bestLag - 1);
  const y1 = best;
  const y2 = corr(bestLag + 1);
  const denom = y0 - 2 * y1 + y2;
  const shift = denom !== 0 ? (0.5 * (y0 - y2)) / denom : 0;
  return sampleRate / (bestLag + shift);
}

/** Tarayıcıda AnalyserNode'dan ~20 Hz perde örneği alır. */
export function startPitchSampler(
  ctx: AudioContext,
  source: MediaStreamAudioSourceNode,
  onSample: (hz: number | null) => void,
  intervalMs = 50,
): () => void {
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  const id = setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    onSample(detectPitch(buf, ctx.sampleRate));
  }, intervalMs);
  return () => {
    clearInterval(id);
    analyser.disconnect();
  };
}
