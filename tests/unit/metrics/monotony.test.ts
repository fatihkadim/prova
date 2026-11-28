import { describe, expect, it } from "vitest";
import { computeMonotony, monotonyLabel, semitoneStd } from "@/lib/metrics/monotony";
import type { TimelineEvent } from "@/lib/types";
import { userSpeech } from "../../helpers";

const pitch = (hzs: (number | null)[], startMs = 100, stepMs = 50): TimelineEvent[] =>
  hzs.map((hz, i) => ({ t: startMs + i * stepMs, type: "pitch", hz }));

describe("monotony", () => {
  it("sabit 200 Hz → std ≈ 0 → monoton", () => {
    const r = computeMonotony([...userSpeech(0, 5000), ...pitch(Array(40).fill(200))]);
    expect(r?.semitoneStd).toBeCloseTo(0, 5);
    expect(r?.label).toBe("monoton");
  });

  it("150–300 Hz arası → canlı", () => {
    const hz = Array.from({ length: 40 }, (_, i) => (i % 2 ? 150 : 300));
    const r = computeMonotony([...userSpeech(0, 5000), ...pitch(hz)]);
    expect(r?.label).toBe("canli");
  });

  it("null örnekler atlanır", () => {
    const hz = [...Array(20).fill(200), ...Array(20).fill(null)];
    const r = computeMonotony([...userSpeech(0, 5000), ...pitch(hz)]);
    expect(r?.semitoneStd).toBe(0);
  });

  it("kullanıcı konuşmuyorken alınan örnekler sayılmaz", () => {
    const tl = [...userSpeech(0, 1000), ...pitch(Array(20).fill(200), 0, 50), ...pitch(Array(20).fill(400), 2000, 50)];
    expect(computeMonotony(tl)?.semitoneStd).toBe(0);
  });

  it("yetersiz örnek → undefined; boş → undefined", () => {
    expect(computeMonotony(pitch([200, 210]))).toBeUndefined();
    expect(computeMonotony([])).toBeUndefined();
    expect(semitoneStd([])).toBe(0);
  });

  it("eşikler", () => {
    expect(monotonyLabel(1.9)).toBe("monoton");
    expect(monotonyLabel(3)).toBe("dengeli");
    expect(monotonyLabel(4.6)).toBe("canli");
  });
});
