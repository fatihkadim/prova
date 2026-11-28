import { describe, expect, it } from "vitest";
import { normalizeTr, splitSentences, tokenizeTr } from "@/lib/metrics/normalize";

describe("normalizeTr", () => {
  it("Türkçe I/ı ve İ/i dönüşümünü doğru yapar", () => {
    expect(normalizeTr("IIı")).toBe("ııı");
    expect(normalizeTr("İİi")).toBe("iii");
    expect(normalizeTr("IIı")).not.toBe(normalizeTr("iii"));
  });
  it("noktalamayı temizler, kesme işaretini birleştirir, boşlukları teke indirir", () => {
    expect(normalizeTr("  Elif'in   babası, iyi mi?! ")).toBe("elifin babası iyi mi");
    expect(normalizeTr("post-op")).toBe("post op");
  });
  it("boş girdi", () => {
    expect(normalizeTr("")).toBe("");
    expect(tokenizeTr("  ...  ")).toEqual([]);
  });
});

describe("splitSentences", () => {
  it("nokta, ünlem, soru ve üç noktadan böler", () => {
    expect(splitSentences("Merhaba. Nasılsınız? Çok zor… Tamam!")).toEqual(["Merhaba.", "Nasılsınız?", "Çok zor…", "Tamam!"]);
  });
});
