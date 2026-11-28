import { describe, expect, it } from "vitest";
import { downsample, floatTo16BitPCM, Pcm16Chunker } from "@/lib/audio/pcm16";
import { EnergyVAD, rms, type VadEvent } from "@/lib/audio/vad";
import { detectPitch } from "@/lib/audio/pitch";
import { decodeWav, encodeWav, makeSilentWav } from "@/lib/audio/wav";
import { sine } from "../helpers";

describe("pcm16", () => {
  it("48 kHz sinüs → 16 kHz: örnek sayısı ⅓, değerler int16 aralığında, little-endian", () => {
    const input = sine(440, 48_000, 1, 0.9);
    const ds = downsample(input, 48_000);
    expect(ds.length).toBe(input.length / 3);
    const bytes = floatTo16BitPCM(ds);
    expect(bytes.byteLength).toBe(ds.length * 2);
    const view = new DataView(bytes);
    for (let i = 0; i < ds.length; i += 97) {
      const v = view.getInt16(i * 2, true);
      expect(v).toBeGreaterThanOrEqual(-32768);
      expect(v).toBeLessThanOrEqual(32767);
    }
  });

  it("little-endian bayt sırası ve kırpma", () => {
    const bytes = new Uint8Array(floatTo16BitPCM(Float32Array.from([1, -1, 2, 0.5])));
    expect([bytes[0], bytes[1]]).toEqual([0xff, 0x7f]); // 32767 LE
    expect([bytes[2], bytes[3]]).toEqual([0x00, 0x80]); // -32768 LE
    expect([bytes[4], bytes[5]]).toEqual([0xff, 0x7f]); // 2 → kırpıldı
  });

  it("chunker 200 ms'lik (3200 örnek = 6400 bayt) parçalar üretir", () => {
    const c = new Pcm16Chunker(48_000);
    const chunks = c.push(sine(200, 48_000, 0.5));
    expect(chunks).toHaveLength(2);
    expect(chunks[0]!.byteLength).toBe(6400);
    expect(c.flush()!.byteLength).toBe(1600 * 2);
    expect(c.flush()).toBeNull();
  });

  it("aynı hızda kopya döner, yukarı örnekleme reddedilir", () => {
    expect(downsample(Float32Array.from([1, 2]), 16_000).length).toBe(2);
    expect(() => downsample(Float32Array.from([1]), 8000)).toThrow();
  });
});

function runVad(segments: { voiced: boolean; ms: number }[], frameMs = 20): VadEvent[] {
  const vad = new EnergyVAD({ rmsThreshold: 0.02, minSilenceMs: 600 });
  const events: VadEvent[] = [];
  let t = 0;
  for (const seg of segments) {
    for (let elapsed = 0; elapsed < seg.ms; elapsed += frameMs) {
      const frame = seg.voiced ? sine(220, 16_000, frameMs / 1000, 0.3) : new Float32Array((16_000 * frameMs) / 1000);
      events.push(...vad.process(frame, t, frameMs));
      t += frameMs;
    }
  }
  return events;
}

describe("vad", () => {
  it("sessizlik → olay yok", () => {
    expect(runVad([{ voiced: false, ms: 2000 }])).toEqual([]);
  });
  it("1 sn ses + 700 ms sessizlik → speech_start + speech_end", () => {
    const ev = runVad([{ voiced: true, ms: 1000 }, { voiced: false, ms: 700 }]);
    expect(ev.map((e) => e.type)).toEqual(["speech_start", "speech_end"]);
    expect(ev[0]!.t).toBe(0);
    expect(ev[1]!.t).toBe(1000);
  });
  it("boş kare RMS 0; reset durumu temizler; isSpeaking durumu izler", () => {
    expect(rms(new Float32Array(0))).toBe(0);
    const vad = new EnergyVAD({ rmsThreshold: 0.02, minSilenceMs: 600 });
    vad.process(sine(220, 16_000, 0.1, 0.3), 0, 100);
    expect(vad.isSpeaking).toBe(true);
    vad.reset();
    expect(vad.isSpeaking).toBe(false);
    expect(vad.process(new Float32Array(1600), 100, 100)).toEqual([]);
  });
  it("varsayılan eşiklerle çalışır", () => {
    const vad = new EnergyVAD();
    expect(vad.process(sine(220, 16_000, 0.1, 0.3), 0, 100).map((e) => e.type)).toEqual(["speech_start"]);
  });
  it("varsayılan eşik 1 sn: 900 ms duraklama turu bölmez, 1.1 sn sessizlik turu bitirir", () => {
    const vad = new EnergyVAD();
    const types: string[] = [];
    let t = 0;
    for (const [voiced, ms] of [[true, 800], [false, 900], [true, 800], [false, 1100]] as const) {
      for (let e = 0; e < ms; e += 20) {
        types.push(...vad.process(voiced ? sine(220, 16_000, 0.02, 0.3) : new Float32Array(320), t, 20).map((x) => x.type));
        t += 20;
      }
    }
    expect(types).toEqual(["speech_start", "speech_end"]);
  });
  it("600 ms'den kısa sessizlik turu bölmez", () => {
    const ev = runVad([{ voiced: true, ms: 500 }, { voiced: false, ms: 400 }, { voiced: true, ms: 500 }, { voiced: false, ms: 700 }]);
    expect(ev.map((e) => e.type)).toEqual(["speech_start", "speech_end"]);
  });
});

describe("pitch", () => {
  it("220 Hz sinüs ≈ 220 Hz", () => {
    expect(detectPitch(sine(220, 16_000, 0.064), 16_000)).toBeCloseTo(220, -1);
  });
  it("alt harmonik hatası yok: her fazda ve 80–380 Hz aralığında doğru frekans", () => {
    for (const hz of [80, 120, 180, 220, 260, 300, 380]) {
      for (let k = 0; k < 12; k++) {
        const b = new Float32Array(1024);
        for (let i = 0; i < b.length; i++) b[i] = 0.3 * Math.sin((2 * Math.PI * hz * i) / 16_000 + k * 0.37);
        expect(detectPitch(b, 16_000), `${hz} Hz, faz ${k}`).toBeCloseTo(hz, -1);
      }
    }
  });
  it("sessizlik → null", () => {
    expect(detectPitch(new Float32Array(1024), 16_000)).toBeNull();
  });
});

describe("wav", () => {
  it("encode → decode gidiş-dönüş", () => {
    const pcm = Int16Array.from([0, 1000, -1000, 32767]);
    const { samples, sampleRate } = decodeWav(encodeWav(pcm, 16_000));
    expect(sampleRate).toBe(16_000);
    expect(Math.round(samples[1]! * 0x8000)).toBe(1000);
    expect(makeSilentWav(100).length).toBe(44 + 1600 * 2);
  });
});
