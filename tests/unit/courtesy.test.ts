// Türk nezaket kalıpları: bulunanlar ve bağlama göre öneriler.
import { describe, expect, it } from "vitest";
import { computeCourtesy, findCourtesy, occasionOf } from "@/lib/metrics/courtesy";
import type { DialogueLine } from "@/lib/types";

const u = (text: string, t = 0): DialogueLine => ({ speaker: "user", text, t });
const kinds = (s: string) => findCourtesy(s).map((f) => f.kind);

describe("nezaket kalıpları", () => {
  it("kalıpları büyük/küçük harf ve noktalamadan bağımsız bulur", () => {
    expect(kinds("Merhaba, kolay gelsin!")).toEqual(["selam", "kapanis"]);
    expect(kinds("Rica etsem bir bakar mısınız?")).toEqual(["rica"]);
    expect(kinds("Kusura bakmayın, geç kaldım.")).toEqual(["ozur"]);
    expect(kinds("Geçmiş olsun, babanız nasıl?")).toEqual(["dilek"]);
    expect(kinds("Sağ olun, eksik olmayın.")).toEqual(["tesekkur"]);
    expect(kinds("Selamlar herkese")).toEqual([]); // "selam" kelimenin parçası olarak sayılmaz
  });

  it("selam yalnızca başta, kapanış yalnızca sonda sayılır", () => {
    const c = computeCourtesy([u("Size bir şey soracağım."), u("Peki."), u("Tamam."), u("İyi günler, merhaba diyelim.")], {});
    expect(c.found.map((f) => f.kind)).toEqual(["kapanis"]);
    expect(c.tips.some((t) => t.includes("selam"))).toBe(true);
  });

  it("bağlama göre öneri: sağlıkta 'geçmiş olsun', bayramda tebrik, pazarlıkta rica", () => {
    const dialog = [u("Merhaba."), u("Durum böyle."), u("Teşekkürler, iyi günler.")];
    expect(computeCourtesy(dialog, { context: "saglik" }).tips.join(" ")).toContain("Geçmiş olsun");
    expect(computeCourtesy(dialog, { context: "gundelik", occasion: "bayram" }).tips.join(" ")).toContain("İyi bayramlar");
    expect(computeCourtesy(dialog, { context: "pazarlik" }).tips.join(" ")).toContain("Rica etsem");
    const good = computeCourtesy([u("Merhaba, geçmiş olsun."), u("Rica etsem oturalım."), u("Teşekkür ederim, kendinize iyi bakın.")], { context: "saglik" });
    expect(good.tips).toEqual([]);
  });

  it("özel gün senaryodan çıkarılır", () => {
    expect(occasionOf({ title: "Bayram sofrasında haber" })).toBe("bayram");
    expect(occasionOf({ title: "Ertelenen ameliyat" })).toBeUndefined();
  });
});
