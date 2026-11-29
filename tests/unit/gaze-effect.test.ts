// Göz temasının karneye etkisi: puan, özet kartları, değerlendirici kuralı ve konuşma sırasındaki hatırlatma.
import { describe, expect, it } from "vitest";
import { systemScore } from "@/lib/self-rating";
import { highlightsOf } from "@/lib/report-highlights";
import { gazeLevel } from "@/lib/metrics/gaze";
import { gazeRule } from "@/lib/prompts/format";
import { GazeNudger } from "@/lib/vision/gaze";
import type { Evaluation, SpikesStep } from "@/lib/types";
import { gazeImportanceOf, type GazeImportance } from "@/lib/scenarios/gaze-importance";
import { SCENARIOS } from "@/lib/scenarios";

const found = [{ quote: "x", evidenceFound: true }];
const step = (status: SpikesStep["status"], label = "Adım") => ({ key: "S1", label, status, evidence: found, comment: `${label} yorum` }) as unknown as SpikesStep;
const ev = (spikes: SpikesStep[], strengths: string[] = []): Evaluation => ({ framework: "SPIKES", spikes, strengths, suggestions: [], summary: "" });
const gaze = (r: number) => ({ gaze: { atCameraRatio: r } });

describe("gazeLevel", () => {
  it("eşikler: %70 ve üstü iyi, %50–69 orta, altı zayıf", () => {
    expect(gazeLevel(0.7)).toBe("iyi");
    expect(gazeLevel(0.69)).toBe("orta");
    expect(gazeLevel(0.5)).toBe("orta");
    expect(gazeLevel(0.49)).toBe("zayif");
  });
});

describe("systemScore + göz teması", () => {
  const two = ev([step("yapildi"), step("yapildi")]);
  it("kamera yoksa puan değişmez", () => {
    expect(systemScore(two)).toBe(5);
    expect(systemScore(two, {})).toBe(5);
  });
  it("zayıf göz teması puanı düşürür, iyi göz teması korur", () => {
    expect(systemScore(two, gaze(0.9))).toBe(5);
    expect(systemScore(two, gaze(0.2))).toBe(4); // 2/3 → 1 + round(2,67) = 4
    expect(systemScore(ev([step("yapilmadi")]), gaze(0.9))).toBe(3); // 1/2
  });
  it("adımı olmayan karnede göz teması tek başına puan üretmez", () => {
    expect(systemScore({ framework: "SUNUM", strengths: [], suggestions: [], summary: "" }, gaze(0.9))).toBeNull();
  });
});

describe("karne özeti + göz teması", () => {
  it("zayıfsa ve eksik adım yoksa en önemli eksik göz temasıdır (önemi bilinmeyen eski karne: normal)", () => {
    const h = highlightsOf(ev([step("yapildi"), step("yapildi", "Algı")]), gaze(0.3));
    expect(h.gap?.label).toBe("Göz teması");
    expect(h.gap?.comment).toContain("%30");
  });
  it("hiç yapılmamış adım göz temasından önce gelir", () => {
    expect(highlightsOf(ev([step("yapilmadi", "Özet")]), gaze(0.1)).gap?.label).toBe("Özet");
  });
  it("iyi göz teması, başka güçlü yön yoksa iyi yapılan olur", () => {
    expect(highlightsOf(ev([step("kismen")]), gaze(0.85)).good).toContain("%85");
    expect(highlightsOf(ev([step("kismen")], ["Sakin kaldınız."]), gaze(0.85)).good).toBe("Sakin kaldınız.");
  });
});

describe("gazeRule (değerlendirici)", () => {
  it("kamera yoksa boş, varsa seviyeye göre talimat", () => {
    expect(gazeRule({})).toBe("");
    expect(gazeRule(gaze(0.3))).toContain("MUTLAKA");
    expect(gazeRule(gaze(0.3))).toContain("%30");
    expect(gazeRule(gaze(0.8))).toContain("strengths");
  });
});

describe("GazeNudger", () => {
  it("konuşurken ~3 sn bakılmazsa bir kez uyarır, sonra bekleme süresi boyunca susar", () => {
    const n = new GazeNudger(30, 0.3, 20_000);
    let fired = 0;
    for (let i = 0; i < 30; i++) if (n.push(false, true, i * 100)) fired++;
    expect(fired).toBe(1);
    for (let i = 30; i < 120; i++) if (n.push(false, true, i * 100)) fired++;
    expect(fired).toBe(1); // 12 sn: bekleme süresi dolmadı
    for (let i = 200; i < 240; i++) if (n.push(false, true, i * 100)) fired++;
    expect(fired).toBe(2);
  });
  it("susarken ve kameraya bakarken uyarmaz", () => {
    const n = new GazeNudger(30);
    for (let i = 0; i < 100; i++) expect(n.push(false, false, i * 100)).toBe(false);
    for (let i = 0; i < 100; i++) expect(n.push(true, true, i * 100)).toBe(false);
  });
});

describe("göz temasının senaryoya göre önemi", () => {
  const gz = (r: number, importance: GazeImportance) => ({ gaze: { atCameraRatio: r, importance } });

  it("hazır senaryolar: mülakat yüksek, sağlık/satış normal, sofra/pazarlık düşük, telefon yok", () => {
    const got = Object.fromEntries(SCENARIOS.map((s) => [s.id, gazeImportanceOf(s)]));
    expect(got).toEqual({
      "sahne-cv": "yuksek", "sahne-star": "yuksek", "sahne-tanit": "yuksek",
      "zk-kritik-baba": "normal", "zk-ofkeli-ogul": "normal", "satis-b2b-yazilim": "normal",
      "tr-bayram-haber": "dusuk", "tr-galeri-pazarlik": "dusuk",
      "tel-klinik-arama": "yok", "tel-teslimat-gecikme": "yok",
    });
  });

  it("senaryo kendi önemini seçebilir", () => {
    expect(gazeImportanceOf({ mode: "satis", context: "pazarlik", gazeImportance: "yuksek" })).toBe("yuksek");
  });

  it("puan: aynı zayıf göz teması mülakatta en çok, sofrada az düşürür, telefonda hiç düşürmez", () => {
    const four = ev([step("yapildi"), step("yapildi"), step("yapildi"), step("yapildi")]);
    expect(systemScore(four, gz(0.1, "yuksek"))).toBe(4); // 4/6
    expect(systemScore(four, gz(0.1, "normal"))).toBe(4); // 4/5
    expect(systemScore(four, gz(0.1, "dusuk"))).toBe(5); // 4/4,5
    expect(systemScore(four, gz(0.1, "yok"))).toBe(5);
    const one = ev([step("yapildi")]);
    expect(systemScore(one, gz(0.1, "yuksek"))).toBe(2); // 1/3
    expect(systemScore(one, gz(0.1, "normal"))).toBe(3); // 1/2
    expect(systemScore(one, gz(0.1, "dusuk"))).toBe(4); // 1/1,5
  });

  it("özet: mülakatta kısmen adımın önüne geçer, normalde arkasında kalır, sofrada yalnız başka eksik yoksa, telefonda hiç", () => {
    const partial = ev([step("yapildi"), step("kismen", "Algı")]);
    expect(highlightsOf(partial, gz(0.2, "yuksek")).gap?.label).toBe("Göz teması");
    expect(highlightsOf(partial, gz(0.2, "normal")).gap?.label).toBe("Algı");
    expect(highlightsOf(partial, gz(0.2, "dusuk")).gap?.label).toBe("Algı");
    const allDone = ev([step("yapildi")]);
    expect(highlightsOf(allDone, gz(0.2, "dusuk")).gap?.label).toBe("Göz teması");
    expect(highlightsOf(allDone, gz(0.2, "yok")).gap).toBeNull();
    expect(highlightsOf(ev([step("kismen")]), gz(0.9, "yok")).good).toBeNull();
  });

  it("değerlendirici: telefonda değinme, mülakatta ilk eksik, sofrada ana eksik yapma", () => {
    expect(gazeRule(gz(0.2, "yok"))).toContain("değinme");
    expect(gazeRule(gz(0.2, "yuksek"))).toContain("ilk eksiği");
    expect(gazeRule(gz(0.2, "dusuk"))).toContain("ana eksik yapma");
    expect(gazeRule(gz(0.6, "yuksek"))).toContain("MUTLAKA");
    expect(gazeRule(gz(0.6, "dusuk"))).toContain("gerek yok");
  });
});
