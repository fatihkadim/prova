import { describe, expect, it } from "vitest";
import { computeJargon, findJargonInSentence } from "@/lib/metrics/jargon";
import type { DialogueLine } from "@/lib/types";

const user = (text: string, t = 0): DialogueLine => ({ speaker: "user", text, t });

describe("jargon", () => {
  it('"entübe ettik", "Entübasyon", "prognozu" → 3 eşleşme', () => {
    const r = computeJargon([user("Babanızı entübe ettik."), user("Entübasyon gerekti.", 5000), user("Prognozu belirsiz.", 9000)]);
    expect(r.map((j) => j.term)).toEqual(["entübe", "entübasyon", "prognoz"]);
    expect(r[1]).toEqual({ term: "entübasyon", at: 5, sentence: "Entübasyon gerekti." });
  });

  it('"tüp" → 0', () => {
    expect(computeJargon([user("Ağzına bir tüp yerleştirdik.")])).toEqual([]);
  });

  it("karakter satırları taranmaz", () => {
    expect(computeJargon([{ speaker: "character", text: "Ne demek entübe?", t: 0 }])).toEqual([]);
  });

  it("çok kelimeli terim tek sayılır; kısaltmalar büyük harfe duyarlı", () => {
    expect(findJargonInSentence("Kardiyak arrest geçirdi.")).toEqual(["kardiyak arrest"]);
    expect(findJargonInSentence("Uygun musunuz, konuşalım mı?")).toEqual([]);
    expect(findJargonInSentence("MI geçirmiş, KOAH'ı da var.")).toEqual(["MI", "KOAH"]);
  });

  it("boş girdi", () => {
    expect(computeJargon([])).toEqual([]);
  });
});
