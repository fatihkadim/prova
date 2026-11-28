import { describe, expect, it } from "vitest";
import { shouldReduceMotion } from "@/components/MotionGuard";

const frames = (fps: number, n = 60) => Array.from({ length: n }, () => 1000 / fps);

describe("shouldReduceMotion — zayıf makinede arka plan hareketini durdurma kararı", () => {
  it("60 ve 144 Hz ekranlarda akıcı çizimde hareket sürer", () => {
    expect(shouldReduceMotion(frames(60))).toBe(false);
    expect(shouldReduceMotion(frames(144))).toBe(false);
  });
  it("ortalama 40 fps altında hareket durur", () => {
    expect(shouldReduceMotion(frames(30))).toBe(true);
    expect(shouldReduceMotion(frames(8))).toBe(true);
  });
  it("tek bir takılma kararı bozmaz (ortalamaya bakılır)", () => {
    expect(shouldReduceMotion([...frames(60, 59), 200])).toBe(false);
  });
  it("yetersiz örnekle karar verilmez", () => {
    expect(shouldReduceMotion(frames(5, 5))).toBe(false);
  });
});
