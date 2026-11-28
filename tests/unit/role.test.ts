import { describe, expect, it } from "vitest";
import { parseRole } from "@/lib/role";

describe("parseRole", () => {
  it("çerez yoksa rol yok", () => {
    expect(parseRole(null)).toEqual({ role: null, name: "" });
    expect(parseRole("x=1")).toEqual({ role: null, name: "" });
  });

  it("öğrenci rolünde ad okunmaz", () => {
    expect(parseRole("prova-rol=ogrenci; prova-ad=Ali")).toEqual({ role: "ogrenci", name: "" });
  });

  it("eğitmen adını Türkçe karakterlerle çözer", () => {
    expect(parseRole(`a=b; prova-rol=egitmen; prova-ad=${encodeURIComponent("Ayşe Yılmaz")}`)).toEqual({ role: "egitmen", name: "Ayşe Yılmaz" });
  });

  it("bilinmeyen rol ve bozuk çerez yok sayılır", () => {
    expect(parseRole("prova-rol=admin").role).toBeNull();
    expect(parseRole("prova-rol=egitmen; prova-ad=%E0%A4%A").name).toBe("");
  });
});
