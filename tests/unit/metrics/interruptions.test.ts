import { describe, expect, it } from "vitest";
import { computeInterruptions } from "@/lib/metrics/interruptions";
import type { TimelineEvent } from "@/lib/types";
import { charTurn } from "../../helpers";

const start = (t: number): TimelineEvent => ({ t, type: "user_speech_start" });

describe("computeInterruptions (karakter 10,0–14,0 sn)", () => {
  const char = charTurn(1, 10_000, 14_000);
  it("10,2'de başlarsa → 0 (300 ms tolerans)", () => {
    expect(computeInterruptions([...char, start(10_200)]).count).toBe(0);
  });
  it("12,0'de başlarsa → 1, çakışma 2 sn", () => {
    const r = computeInterruptions([...char, start(12_000)]);
    expect(r.count).toBe(1);
    expect(r.items[0]).toEqual({ at: 12, overlapSec: 2 });
  });
  it("14,5'te başlarsa → 0", () => {
    expect(computeInterruptions([...char, start(14_500)]).count).toBe(0);
  });
  it("sınır: tam 10,3 sayılır", () => {
    expect(computeInterruptions([...char, start(10_300)]).count).toBe(1);
  });
  it("boş girdi", () => {
    expect(computeInterruptions([])).toEqual({ count: 0, items: [] });
  });
});
