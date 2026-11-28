import { describe, expect, it } from "vitest";
import { countFillersInText, countFillersInWords, isStrongFiller } from "@/lib/metrics/fillers";
import { w } from "../../helpers";

describe("fillers", () => {
  it('"Iıı, şey, yani" → strong 3', () => {
    const r = countFillersInText("Iıı, şey, yani");
    expect(r.total).toBe(3);
    expect(r.byWord).toEqual({ ııı: 1, şey: 1, yani: 1 });
  });

  it('"Aslında haklısınız" → weak 1, strong 0', () => {
    const r = countFillersInText("Aslında haklısınız");
    expect(r.total).toBe(0);
    expect(r.weak?.total).toBe(1);
    expect(r.weak?.byWord).toEqual({ aslında: 1 });
  });

  it("büyük harf ve noktalama sonucu değiştirmez", () => {
    expect(countFillersInText("ŞEY... YANİ!").total).toBe(countFillersInText("şey yani").total);
    expect(countFillersInText("ŞEY... YANİ!").total).toBe(2);
  });

  it('Türkçe I/ı: "IIı" dolgudur, "iii" değildir', () => {
    expect(isStrongFiller("ııı")).toBe(true);
    expect(countFillersInText("IIı").total).toBe(1);
    expect(countFillersInText("iii").total).toBe(0);
  });

  it("uzatılmış dolgular ve çok kelimeli zayıf dolgu", () => {
    expect(countFillersInText("ıııııı eeeee mmmm").total).toBe(3);
    expect(countFillersInText("tamam mı anlaşıldı").weak?.byWord).toEqual({ "tamam mı": 1 });
  });

  it("kelime zamanları ve dakika başı oran", () => {
    const r = countFillersInWords([w("Iıı,", 1, 1.4), w("babanız", 1.5, 2), w("şey", 2.1, 2.3)], 30);
    expect(r.total).toBe(2);
    expect(r.at).toEqual([1, 2.1]);
    expect(r.perMin).toBe(4);
  });

  it("boş girdi", () => {
    const r = countFillersInWords([], 0);
    expect(r.total).toBe(0);
    expect(r.perMin).toBe(0);
  });
});
