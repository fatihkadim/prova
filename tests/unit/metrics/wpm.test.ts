import { describe, expect, it } from "vitest";
import { computeWpm, wpmLabel } from "@/lib/metrics/wpm";
import { charTurn, spreadWords } from "../../helpers";

describe("computeWpm", () => {
  it("60 kelime / 30 sn konuşma → 120", () => {
    const words = spreadWords(60, 0, 30);
    words[words.length - 1]!.end = 30;
    expect(computeWpm(words, []).wpm).toBe(120);
  });

  it("karakterin konuştuğu süre paydaya girmez", () => {
    // 30 kelime 0–15 sn, karakter 16–40 sn, 30 kelime 41–56 sn → konuşma 30 sn
    const a = spreadWords(30, 0, 15);
    a[a.length - 1]!.end = 15;
    const b = spreadWords(30, 41, 56);
    b[b.length - 1]!.end = 56;
    const res = computeWpm([...a, ...b], charTurn(1, 16_000, 40_000));
    expect(res.speakingTimeSec).toBeCloseTo(30, 5);
    expect(res.wpm).toBe(120);
  });

  it("boş girdi → 0", () => {
    expect(computeWpm([], [])).toEqual({ wpm: 0, speakingTimeSec: 0 });
  });

  it("etiketler", () => {
    expect(wpmLabel(80, { min: 90, max: 130 })).toBe("yavas");
    expect(wpmLabel(110, { min: 90, max: 130 })).toBe("ideal");
    expect(wpmLabel(160, { min: 90, max: 130 })).toBe("hizli");
  });
});
