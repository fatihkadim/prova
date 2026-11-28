// Karnenin başındaki üç madde: iyi yapılan, en önemli eksik, bir dahaki provada denenecek cümle.
import { describe, expect, it } from "vitest";
import { highlightsOf } from "@/lib/report-highlights";
import type { Evaluation } from "@/lib/types";

const base = { strengths: ["Kendinizi tanıtarak başladınız."], suggestions: [{ original: "Kötüleşti.", better: "Size zor bir haber vermem gerekiyor.", why: "Uyarı cümlesi hazırlar." }], summary: "" };

describe("karne özeti", () => {
  it("SPIKES: güçlü yan, ilk yapılmayan adım, ilk öneri", () => {
    const e = { ...base, framework: "SPIKES", spikes: [
      { key: "S1", label: "Ortamı hazırlama", status: "yapildi", evidence: [], comment: "İyi." },
      { key: "P", label: "Algıyı öğrenme", status: "kismen", evidence: [], comment: "Kısmen." },
      { key: "E", label: "Duygulara yanıt", status: "yapilmadi", evidence: [], comment: "Duyguyu adlandırmadınız." },
    ] } as Evaluation;
    expect(highlightsOf(e)).toEqual({
      good: "Kendinizi tanıtarak başladınız.",
      gap: { label: "Duygulara yanıt", comment: "Duyguyu adlandırmadınız." },
      tryLine: { better: "Size zor bir haber vermem gerekiyor.", why: "Uyarı cümlesi hazırlar." },
    });
  });
  it("STAR: eksik yoksa 'kısmen' olan; güçlü yan yoksa yapılan adım", () => {
    const e = { framework: "STAR", strengths: [], suggestions: [], summary: "", star: [
      { key: "S", present: "yapildi", evidence: [], comment: "Durumu net anlattınız." },
      { key: "R", present: "kismen", evidence: [], comment: "Sonucu ölçmediniz." },
    ] } as unknown as Evaluation;
    expect(highlightsOf(e)).toEqual({ good: "Durum: Durumu net anlattınız.", gap: { label: "Sonuç", comment: "Sonucu ölçmediniz." }, tryLine: null });
  });
});
