// INT-CAT — senaryo kataloğu ile dosyalar, demo karnesi ve arayüz arasındaki bağlar.
// Tek tek: npx vitest run --project int -t "INT-CAT"
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SCENARIOS, scenariosByMode, characterName, startMood } from "@/lib/scenarios";
import { loadSessionOrDemo } from "@/lib/demo";
import { EMOTION_DOT, EMOTION_LABEL, DIFFICULTY_LABEL } from "@/lib/labels";
import type { Emotion } from "@/lib/types";

const EMOTIONS = Object.keys(EMOTION_LABEL) as Emotion[];

describe("INT-CAT senaryo kataloğu", () => {
  it("telefon botu yalnızca telefon görüşmesi olarak yazılmış senaryoları alır", () => {
    const phone = SCENARIOS.filter((s) => s.channel === "telefon");
    expect(phone.map((s) => s.id).sort()).toEqual(["tel-klinik-arama", "tel-teslimat-gecikme"]);
    for (const s of phone) expect(s.medicalFacts).toContain("telefon görüşmesi");
  });
  it("10 senaryo var; id'ler benzersiz; her mod en az bir senaryo içeriyor", () => {
    expect(SCENARIOS).toHaveLength(10);
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
    expect(scenariosByMode("zor-konusma").length).toBeGreaterThan(0);
    expect(scenariosByMode("sahne").length).toBeGreaterThan(0);
    expect(scenariosByMode("satis").length).toBeGreaterThan(0);
  });

  for (const s of SCENARIOS) {
    it(`${s.id}: çerçeve moda uygun, karakter/soru alanları tutarlı, başlangıç duygu durumu 0–100`, () => {
      if (s.mode === "zor-konusma") {
        expect(s.framework).toBe("SPIKES");
        expect(s.character).toBeDefined();
      } else if (s.mode === "satis") {
        expect(s.framework).toBe("SATIS");
        expect(s.character).toBeDefined();
        expect(s.character!.questions?.length).toBeGreaterThan(0);
        expect(s.medicalFacts).toBeTruthy(); // ürün ve müşteri gerçekleri
      } else {
        expect(["STAR", "SUNUM"]).toContain(s.framework);
        expect(s.question).toBeTruthy();
      }
      expect(DIFFICULTY_LABEL[s.difficulty]).toBeTruthy();
      expect(characterName(s).length).toBeGreaterThan(0);
      const m = startMood(s);
      expect(m).toBeGreaterThanOrEqual(0);
      expect(m).toBeLessThanOrEqual(100);
    });

    if (s.character) {
      // Görsel kökü: senaryodaki avatar (yoksa karakterin adı). Bir görseli birden fazla karakter kullanabilir.
      const slug = s.character.avatar ?? s.character.name.toLocaleLowerCase("tr-TR");
      it(`${s.id}: ${s.character.name} için her duygunun sentetik fotoğrafı (.webp) var`, () => {
        const missing = EMOTIONS.filter((e) => !existsSync(path.resolve("public/characters", `${slug}-${e}.webp`)));
        expect(missing).toEqual([]);
      });
      for (const o of s.counterparts ?? []) {
        it(`${s.id}~${o.id}: ${o.name} için her duygunun fotoğrafı var`, () => {
          const missing = EMOTIONS.filter((e) => !existsSync(path.resolve("public/characters", `${o.avatar}-${e}.webp`)));
          expect(missing).toEqual([]);
        });
      }
    }
  }

  it("her duygunun etiketi ve rozet rengi tanımlı", () => {
    for (const e of EMOTIONS) {
      expect(EMOTION_LABEL[e]).toBeTruthy();
      expect(EMOTION_DOT[e]).toMatch(/^bg-/);
    }
  });
});

describe("INT-CAT demo karnesi (DEMO_REPLAY)", () => {
  it("data/demo/demo.json okunur, var olan bir senaryoya bağlı ve karne alanları dolu", async () => {
    const demo = await loadSessionOrDemo("demo");
    expect(demo).not.toBeNull();
    expect(SCENARIOS.some((s) => s.id === demo!.scenarioId)).toBe(true);
    expect(demo!.evaluation.framework).toBeTruthy();
    expect(demo!.metrics.moodCurve).toBeDefined();
    expect(demo!.dialogue.length).toBeGreaterThan(0);
  });

  it("bilinmeyen id → null (karne sayfası 404 gösterir)", async () => {
    expect(await loadSessionOrDemo("20990101-000000-yokyok")).toBeNull();
  });
});

describe("karşı kişi görselleri", () => {
  for (const s of SCENARIOS) {
    for (const o of s.counterparts ?? []) {
      it(`${s.id} / ${o.id}: ${o.name} görselleri var`, () => {
        // Sahne'de mülakatçının duygusu hep "sakin"
        const emotions = s.character ? EMOTIONS : (["sakin"] as const);
        const missing = emotions.filter((e) => !existsSync(path.resolve("public/characters", `${o.avatar}-${e}.webp`)));
        expect(missing).toEqual([]);
      });
    }
  }
});
