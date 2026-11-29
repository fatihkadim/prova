// Elle düzeltilmiş transkript satırı: ses tanımanın ilk metni de kayıttan önce maskelenir.
import { describe, expect, it } from "vitest";
import { maskLines, maskPII } from "@/lib/privacy/mask";

describe("maskLines", () => {
  it("düzeltilmiş satırda hem metni hem ilk hâlini maskeler", () => {
    const raw = "Telefonum 0532 123 45 67";
    const [line] = maskLines([{ speaker: "user", text: "Numaram değişti", original: raw, t: 0 }]);
    expect(line!.original).toBe(maskPII(raw));
    expect(line!.original).not.toContain("123 45 67");
  });
  it("değişiklik yoksa aynı nesneyi döndürür", () => {
    const l = { speaker: "user", text: "Merhaba", t: 0 };
    expect(maskLines([l])[0]).toBe(l);
  });
});
