import { describe, expect, it } from "vitest";
import { DIGITAL_SILENCE_PEAK, isDigitalSilence, micProblemMessage, peakOf } from "@/lib/audio/mic-watch";

describe("mikrofon izleyicisi", () => {
  it("tepe değeri negatif örnekleri de sayar", () => {
    expect(peakOf(new Float32Array([0, 0.1, -0.4, 0.2]))).toBeCloseTo(0.4);
    expect(peakOf(new Float32Array(2048))).toBe(0);
  });

  it("dijital sessizlik: sıfır ve çok küçük değerler sessiz, sessiz odanın gürültüsü sessiz değil", () => {
    expect(isDigitalSilence(0)).toBe(true);
    expect(isDigitalSilence(DIGITAL_SILENCE_PEAK / 2)).toBe(true);
    expect(isDigitalSilence(0.003)).toBe(false); // sessiz odada çalışan mikrofonun tipik gürültü tepesi
    expect(isDigitalSilence(0.3)).toBe(false); // konuşma
  });

  it("kullanıcıya ne yapacağını söyler", () => {
    expect(micProblemMessage("sessiz")).toContain("doğru mikrofonun seçili");
    expect(micProblemMessage("sessiz")).toContain("yazılı mod");
    expect(micProblemMessage("kapandi")).toContain("bağlantısı kesildi");
  });
});
