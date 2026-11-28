import { describe, expect, it } from "vitest";
import { computeSilenceTolerance, silenceLabel } from "@/lib/metrics/silence";
import { charTurn, w } from "../../helpers";

describe("computeSilenceTolerance", () => {
  it("agliyor turu 20,0'de bitti, ilk kelime 21,4 → 1,4 sn, acele", () => {
    const r = computeSilenceTolerance([w("Bunu", 21.4, 21.7)], charTurn(3, 16_000, 20_000, "agliyor"));
    expect(r.afterEmotionalTurns).toEqual([{ turn: 3, waitSec: 1.4 }]);
    expect(r.avgSec).toBe(1.4);
    expect(silenceLabel(1.4)).toBe("acele");
  });

  it("duygusal olmayan turlar sayılmaz", () => {
    const r = computeSilenceTolerance([w("a", 21, 22)], charTurn(1, 16_000, 20_000, "endiseli"));
    expect(r.afterEmotionalTurns).toEqual([]);
    expect(r.avgSec).toBe(0);
  });

  it("uzgun ve sokta da sayılır, ortalama alınır", () => {
    const tl = [...charTurn(1, 0, 2000, "uzgun"), ...charTurn(2, 10_000, 12_000, "sokta")];
    const r = computeSilenceTolerance([w("a", 5, 5.5), w("b", 15, 15.5)], tl);
    expect(r.afterEmotionalTurns.map((i) => i.waitSec)).toEqual([3, 3]);
    expect(r.avgSec).toBe(3);
  });

  it("etiketler", () => {
    expect(silenceLabel(3)).toBe("iyi");
    expect(silenceLabel(7)).toBe("iyi");
    expect(silenceLabel(9)).toBe("uzun");
  });

  it("boş girdi", () => {
    expect(computeSilenceTolerance([], [])).toEqual({ afterEmotionalTurns: [], avgSec: 0 });
  });
});
