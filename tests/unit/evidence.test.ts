import { describe, expect, it } from "vitest";
import { findQuote, isUnsupported, similarity, validateEvidence } from "@/lib/evidence";
import type { DialogueLine, Evaluation } from "@/lib/types";

const dialogue: DialogueLine[] = [
  { speaker: "user", text: "Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı?", t: 12_000 },
  { speaker: "character", text: "Hemşire hanım, babam nasıl? Sabah iyiydi.", t: 20_000 },
  { speaker: "user", text: "Bunu duymak çok zor, biliyorum. Buradayım.", t: 150_000 },
];

describe("findQuote", () => {
  it("birebir alıntı → bulundu", () => {
    expect(findQuote("Bunu duymak çok zor, biliyorum.", dialogue)).toMatchObject({ found: true, score: 1, lineIndex: 2 });
  });
  it("noktalama ve büyük/küçük harf farkı → bulundu", () => {
    expect(findQuote("merhaba ben AYŞE babanızın hemşiresiyim", dialogue).found).toBe(true);
  });
  it("bir kelimesi değişmiş alıntı (≥ %85) → bulundu", () => {
    const m = findQuote("Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım", dialogue);
    expect(m.found).toBe(true);
    const changed = findQuote("Merhaba ben Ayşe, babanızın hemşiresi. Şöyle oturalım mı?", dialogue);
    expect(changed.found).toBe(true);
    expect(changed.score).toBeGreaterThanOrEqual(0.85);
  });
  it("uydurma alıntı → bulunamadı", () => {
    expect(findQuote("Babanız ölmek üzere, hazırlıklı olun.", dialogue).found).toBe(false);
  });
  it("karakterin cümlesinden alıntı → bulunamadı", () => {
    expect(findQuote("Hemşire hanım, babam nasıl?", dialogue).found).toBe(false);
  });
  it("boş alıntı → bulunamadı", () => {
    expect(findQuote("", dialogue).found).toBe(false);
  });
});

describe("validateEvidence", () => {
  const evaluation: Evaluation = {
    framework: "SPIKES",
    spikes: [
      { key: "S1", label: "Ortam", status: "yapildi", evidence: [{ quote: "ben Ayşe, babanızın hemşiresiyim" }], comment: "" },
      { key: "P", label: "Algı", status: "yapildi", evidence: [{ quote: "Size ne anlatıldı?" }], comment: "" },
      { key: "I", label: "Davet", status: "yapilmadi", evidence: [], comment: "" },
    ],
    strengths: [],
    suggestions: [
      { original: "Buradayım.", better: "Buradayım, acele etmeyin.", why: "x" },
      { original: "Uydurma cümle burada.", better: "-", why: "x" },
    ],
    summary: "",
  };
  const out = validateEvidence(evaluation, dialogue);

  it("evidenceFound alanlarını doldurur ve zamanı ekler", () => {
    expect(out.spikes![0]!.evidence[0]).toMatchObject({ evidenceFound: true, at: 12 });
    expect(out.spikes![1]!.evidence[0]!.evidenceFound).toBe(false);
  });
  it("kanıtsız adım işaretlenir, yapılmadı adımı kanıtsız sayılmaz", () => {
    expect(isUnsupported(out.spikes![0]!)).toBe(false);
    expect(isUnsupported(out.spikes![1]!)).toBe(true);
    expect(isUnsupported(out.spikes![2]!)).toBe(false);
  });
  it("transkriptte olmayan öneri atılır", () => {
    expect(out.suggestions.map((s) => s.original)).toEqual(["Buradayım."]);
  });
});

describe("similarity", () => {
  it("uç durumlar", () => {
    expect(similarity("abc", "abc")).toBe(1);
    expect(similarity("", "abc")).toBe(0);
    expect(similarity("kitap", "kitab")).toBeCloseTo(0.8);
  });
});
