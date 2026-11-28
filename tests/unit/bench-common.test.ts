import { describe, expect, it } from "vitest";
import { p50, p90, percentile, wer } from "@/scripts/provider-bench/common";

describe("bench yardımcıları", () => {
  it("WER: aynı metin 0, normalize farkı 0, bir kelime eksik 1/n", () => {
    expect(wer("Babanızın durumu kötüleşti", "babanızın durumu kötüleşti.")).toBe(0);
    expect(wer("bir iki üç dört", "bir iki dört")).toBe(0.25);
    expect(wer("", "")).toBe(0);
    expect(wer("", "fazla")).toBe(1);
  });
  it("yüzdelikler (en yakın sıra yöntemi)", () => {
    const xs = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    expect(p50(xs)).toBe(50);
    expect(p90(xs)).toBe(90);
    expect(percentile([], 50)).toBeNaN();
  });
});
