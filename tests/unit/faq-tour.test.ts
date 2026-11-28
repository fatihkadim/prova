import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FAQ, FAQ_CATEGORIES, fold } from "@/lib/faq";
import { TOURS, tourFor } from "@/lib/tour/steps";
import { TOUR_IDS, tourKey } from "@/lib/tour/keys";

const pageExists = (href: string) => {
  const p = href.split(/[?#]/)[0]!;
  return existsSync(path.resolve("app", ...p.split("/").filter(Boolean), "page.tsx"));
};

describe("SSS", () => {
  it("15 soru, kimlikler benzersiz ve bağlantı dostu, her kategoride en az bir soru", () => {
    expect(FAQ).toHaveLength(15);
    expect(new Set(FAQ.map((f) => f.id)).size).toBe(15);
    for (const f of FAQ) {
      expect(f.id).toMatch(/^[a-z0-9-]+$/);
      expect(f.q.endsWith("?")).toBe(true);
      expect(f.a.length).toBeGreaterThan(80);
      expect(f.sources.length).toBeGreaterThan(0);
    }
    for (const c of FAQ_CATEGORIES) expect(FAQ.some((f) => f.category === c.id), c.id).toBe(true);
  });

  it("cevaplardaki bağlantılar var olan sayfalara gider", () => {
    for (const f of FAQ) if (f.link) expect(pageExists(f.link.href), f.link.href).toBe(true);
  });

  it("saklama süresi cevabı yapılandırmanın varsayılanıyla aynı", async () => {
    const { serverConfig } = await import("@/lib/config");
    const days = serverConfig.retentionDays();
    expect(FAQ.find((f) => f.id === "verilerimi-silme")?.a).toContain(`${days} gün`);
  });

  it("arama Türkçe harf farklarını gözetmez ve metin uzunluğunu korur (vurgulama için)", () => {
    expect(fold("KAMERA görüntüm")).toBe(fold("kamera goruntum"));
    expect(fold("Işık İçin Şöyle Ğ")).toBe("isik icin soyle g");
    for (const f of FAQ) {
      expect(fold(f.q)).toHaveLength(f.q.length);
      expect(fold(f.a)).toHaveLength(f.a.length);
    }
  });
});

describe("tanıtım turları", () => {
  it("her tur kimliği tanımlı, adımlar dolu, sayfa eşleşmeleri çakışmıyor", () => {
    expect(TOURS.map((t) => t.id).sort()).toEqual([...TOUR_IDS].sort());
    for (const t of TOURS) {
      expect(t.steps.length, t.id).toBeGreaterThan(0);
      for (const s of t.steps) {
        expect(s.title.length).toBeGreaterThan(2);
        expect(s.body.length).toBeGreaterThan(20);
        if (s.target) expect(() => (s.target!.startsWith("[") ? s.target : null)).not.toThrow();
      }
    }
    expect(tourFor("/")?.id).toBe("ana");
    expect(tourFor("/case/zk-kritik-baba")?.id).toBe("vaka");
    expect(tourFor("/session/zk-kritik-baba")?.id).toBe("prova");
    expect(tourFor("/egitmen")?.id).toBe("egitmen");
    expect(tourFor("/egitmen/senaryo")?.id).toBe("studyo");
    expect(tourFor("/kvkk")).toBeNull();
    expect(tourKey("ana")).toBe("prova-tur:ana");
  });
});
