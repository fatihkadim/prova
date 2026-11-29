import { describe, expect, it } from "vitest";
import { parseCvPlan } from "@/lib/cv/guard";
import { CvPlanSchema } from "@/lib/cv/plan";

const good = {
  headline: "  Bilgisayar mühendisliği son sınıf  ",
  highlights: ["Fintech stajı"],
  questions: ["Stajda ne yaptınız?", "Test otomasyonunu anlatır mısınız?", "Neden bu rol?"],
  opening: "Merhaba, CV'nizi inceledim.",
};

const cases: Array<[string, unknown]> = [
  ["geçerli plan", good],
  ["boş nesne", {}],
  ["null", null],
  ["dizi", [good]],
  ["az soru", { ...good, questions: ["a", "b"] }],
  ["çok soru", { ...good, questions: Array(9).fill("soru") }],
  ["boş vurgu", { ...good, highlights: [] }],
  ["yalnız boşluk başlık", { ...good, headline: "   " }],
  ["uzun açılış", { ...good, opening: "x".repeat(401) }],
  ["sınırda açılış", { ...good, opening: "x".repeat(400) }],
  ["sayı soru", { ...good, questions: [1, 2, 3] }],
  ["fazla alan", { ...good, extra: "yok sayılır" }],
];

describe("parseCvPlan, CvPlanSchema ile aynı sonucu verir", () => {
  for (const [name, input] of cases) {
    it(name, () => {
      const z = CvPlanSchema.safeParse(input);
      expect(parseCvPlan(input)).toEqual(z.success ? z.data : null);
    });
  }
});
