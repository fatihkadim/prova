import { describe, expect, it } from "vitest";
import { moodAtTime, moodBand } from "@/lib/labels";

describe("moodBand (duygu çizgisi değerinin sözlü karşılığı)", () => {
  it("sınırlar: 0–24 kriz, 25–49 gergin, 50–74 dengeli, 75–100 sakin", () => {
    expect([0, 24, 25, 45, 49, 50, 74, 75, 100].map(moodBand)).toEqual([
      "kriz", "kriz", "gergin", "gergin", "gergin", "dengeli", "dengeli", "sakin", "sakin",
    ]);
  });
  it("özellik: değer arttıkça bant hiç geriye gitmez", () => {
    const order = ["kriz", "gergin", "dengeli", "sakin"];
    for (let m = 1; m <= 100; m++) expect(order.indexOf(moodBand(m))).toBeGreaterThanOrEqual(order.indexOf(moodBand(m - 1)));
  });
});

describe("moodAtTime (işaret noktası çizginin üstüne oturur)", () => {
  const pts = [{ t: 0, mood: 40 }, { t: 10, mood: 20 }, { t: 20, mood: 60 }];
  it("noktalar arasında doğrusal, uçlarda sabit", () => {
    expect(moodAtTime(pts, 5)).toBe(30);
    expect(moodAtTime(pts, 15)).toBe(40);
    expect(moodAtTime(pts, 10)).toBe(20);
    expect(moodAtTime(pts, -3)).toBe(40);
    expect(moodAtTime(pts, 99)).toBe(60);
    expect(moodAtTime([], 5)).toBe(50);
  });
  it("özellik: değer her zaman komşu iki noktanın arasında kalır", () => {
    for (let t = 0; t <= 20; t += 0.37) {
      const i = Math.min(2, Math.max(1, Math.ceil(t / 10)));
      const [lo, hi] = [pts[i - 1]!.mood, pts[i]!.mood].sort((a, b) => a - b);
      expect(moodAtTime(pts, t)).toBeGreaterThanOrEqual(lo!);
      expect(moodAtTime(pts, t)).toBeLessThanOrEqual(hi!);
    }
  });
});
