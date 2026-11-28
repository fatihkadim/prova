import { describe, expect, it } from "vitest";
import { computeLongPauses } from "@/lib/metrics/pauses";
import { charTurn, w } from "../../helpers";

describe("computeLongPauses", () => {
  it("2,0 sn boşluk sayılmaz, 2,1 sn sayılır", () => {
    const words = [w("a", 0, 1), w("b", 3, 3.5), w("c", 5.6, 6)];
    const res = computeLongPauses(words, []);
    expect(res.count).toBe(1);
    expect(res.items[0]).toEqual({ at: 3.5, durSec: 2.1 });
  });

  it("turlar arası boşluk sayılmaz", () => {
    const words = [w("a", 0, 1), w("b", 10, 11)];
    expect(computeLongPauses(words, charTurn(1, 2000, 8000)).count).toBe(0);
    // karakter araya girmeseydi sayılırdı
    expect(computeLongPauses(words, []).count).toBe(1);
  });

  it("boş girdi", () => {
    expect(computeLongPauses([], [])).toEqual({ count: 0, items: [] });
  });
});
