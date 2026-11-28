// UNIT-TELEFON — telefon botunun sözlü rıza sınıflaması ve arayan maskeleme.
import { describe, expect, it } from "vitest";
import { classifyConsentReply, classifyDtmf, maskCaller, phoneOpening } from "@/lib/phone/consent";

describe("UNIT-TELEFON rıza cevabı", () => {
  it.each([
    ["Evet.", "evet"],
    ["evet kabul ediyorum", "evet"],
    ["Tamam, olur.", "evet"],
    ["Onaylıyorum", "evet"],
    ["Hayır.", "hayir"],
    ["hayır istemiyorum", "hayir"],
    ["Kabul etmiyorum", "hayir"],
    ["Hayır, evet değil", "hayir"],
  ] as const)("%s → %s", (text, want) => {
    expect(classifyConsentReply(text)).toBe(want);
  });

  it("anlaşılmayan ya da boş cevap null (beklemeye devam)", () => {
    expect(classifyConsentReply("")).toBeNull();
    expect(classifyConsentReply("Alo, kim bu?")).toBeNull();
    expect(classifyConsentReply("evetlerce")).toBeNull(); // kelimenin parçası sayılmaz
  });

  it("tuşlama: 1 kabul, 2 ret, diğerleri yok", () => {
    expect(classifyDtmf("1")).toBe("evet");
    expect(classifyDtmf("2")).toBe("hayir");
    expect(classifyDtmf("#")).toBeNull();
  });
});

describe("UNIT-TELEFON arayan gizliliği", () => {
  it("telefon numarasının yalnızca son iki hanesi görünür", () => {
    expect(maskCaller("+905321234547")).toBe("•••• 47");
    expect(maskCaller("05321234547")).not.toContain("532");
  });
  it("kısa dahili numarası olduğu gibi, boş arayan 'Bilinmeyen'", () => {
    expect(maskCaller("1098")).toBe("Dahili 1098");
    expect(maskCaller("")).toBe("Bilinmeyen arayan");
    expect(maskCaller(undefined)).toBe("Bilinmeyen arayan");
  });
  it("telefonu karakter açar", () => {
    expect(phoneOpening("Derya", "zor-konusma")).toMatch(/^Alo/);
    expect(phoneOpening("Selin", "satis")).toContain("Selin");
  });
});

import { maskNumber, toSantralNumber } from "@/lib/phone/number";

describe("UNIT-TELEFON 'Beni ara' numarası", () => {
  it.each([
    ["0532 123 45 67", "905321234567"],
    ["5321234567", "905321234567"],
    ["+90 (532) 123-45-67", "905321234567"],
    ["905321234567", "905321234567"],
    ["00905321234567", "905321234567"],
    ["0212 945 42 34", "902129454234"],
  ])("%s → %s", (input, want) => {
    expect(toSantralNumber(input)).toBe(want);
  });
  it("geçersiz, kısa ya da özel/ücretli hatlar reddedilir", () => {
    for (const bad of ["", "abc", "0532 123", "0850 123 45 67", "0900 123 45 67", "112", "05321234567890"]) {
      expect(toSantralNumber(bad)).toBeNull();
    }
  });
  it("ekranda yalnız son iki hane", () => {
    expect(maskNumber("905321234567")).toBe("•••• 67");
  });
});
