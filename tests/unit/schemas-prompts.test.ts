import { describe, expect, it } from "vitest";
import { CharacterTurnSchema, EvaluationSchema, extractJson, limitMoodDelta } from "@/lib/schemas";
import { buildCharacterSystemPrompt, buildInterviewerSystemPrompt, historyToMessages } from "@/lib/prompts/character";
import { buildSpikesEvaluatorPrompt } from "@/lib/prompts/evaluator-spikes";
import { buildStageEvaluatorPrompt } from "@/lib/prompts/evaluator-stage";
import { buildSalesEvaluatorPrompt } from "@/lib/prompts/evaluator-sales";
import { formatDialogue, mmss } from "@/lib/prompts/format";
import { getScenario, SCENARIOS, scenariosByMode } from "@/lib/scenarios";
import { breaksRole } from "@/lib/character";
import { THRESHOLDS, serverConfig } from "@/lib/config";
import type { Metrics } from "@/lib/types";

const metrics: Metrics = { measured: true, speakingTimeSec: 30, wpm: 110, longPauses: { count: 0, items: [] }, fillers: { total: 2, perMin: 4, byWord: {}, at: [] }, moodCurve: [] };

describe("CharacterTurnSchema", () => {
  it("mood ve intensity aralık dışıysa kırpılır", () => {
    const r = CharacterTurnSchema.parse({ emotion: "agliyor", intensity: 3, mood: 140, clip: "sob", text: "Hayır.", end: false });
    expect(r.mood).toBe(100);
    expect(r.intensity).toBe(1);
  });
  it("text 3 cümleden uzunsa kısaltılır; sondaki soru korunur", () => {
    const parse = (text: string) => CharacterTurnSchema.parse({ emotion: "sakin", intensity: 0.2, mood: 50, clip: null, text, end: false }).text;
    expect(parse("Bir. İki. Üç. Dört.")).toBe("Bir. İki. Üç.");
    expect(parse("Memnun oldum Ahmet Bey. Stajınız ilginç.")).toBe("Memnun oldum Ahmet Bey. Stajınız ilginç.");
    expect(parse("Memnun oldum. Stajınız ilginç. Ödeme sistemleri kritik. Peki bu alanı neden seçtiniz?")).toBe(
      "Memnun oldum. Stajınız ilginç. Peki bu alanı neden seçtiniz?",
    );
  });
  it("geçersiz duygu reddedilir, bilinmeyen klip null olur", () => {
    expect(CharacterTurnSchema.safeParse({ emotion: "mutlu", intensity: 0, mood: 0, clip: null, text: "x", end: false }).success).toBe(false);
    expect(CharacterTurnSchema.parse({ emotion: "sakin", intensity: 0, mood: 0, clip: "yok", text: "x", end: false }).clip).toBeNull();
  });
  it("mood değişimi tur başına ±25 ile sınırlanır", () => {
    const base = CharacterTurnSchema.parse({ emotion: "agliyor", intensity: 1, mood: 0, clip: null, text: "x", end: false });
    expect(limitMoodDelta(base, 60).mood).toBe(35);
    expect(limitMoodDelta({ ...base, mood: 100 }, 60).mood).toBe(85);
    expect(limitMoodDelta(base, null).mood).toBe(0);
  });
});

describe("EvaluationSchema & extractJson", () => {
  it("```json bloğunu ve önündeki metni ayıklar", () => {
    expect(extractJson('İşte:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(() => extractJson("JSON yok")).toThrow();
  });
  it("strengths en fazla 3, suggestions en fazla 4", () => {
    const r = EvaluationSchema.parse({
      framework: "SPIKES", strengths: ["a", "b", "c", "d"],
      suggestions: Array(6).fill({ original: "x", better: "y", why: "z" }), summary: "",
    });
    expect(r.strengths).toHaveLength(3);
    expect(r.suggestions).toHaveLength(4);
  });
});

describe("senaryolar", () => {
  it("en az 2 Zor Konuşma, 1 Sahne; hepsi şemaya uygun", () => {
    expect(scenariosByMode("zor-konusma").length).toBeGreaterThanOrEqual(2);
    expect(scenariosByMode("sahne").length).toBeGreaterThanOrEqual(1);
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
  });
  it("Elif ve Derya: ElevenLabs Türkçe kütüphane sesi, Freya yedekte (leyla / zeynep)", () => {
    expect(getScenario("zk-kritik-baba")?.character?.voice).toMatchObject({ provider: "elevenlabs", voiceId: "aEJD8mYP0nuof1XHShVY", fallbackFreyaVoiceId: "leyla" });
    expect(getScenario("zk-ofkeli-ogul")?.character?.voice).toMatchObject({ provider: "elevenlabs", voiceId: "oPC5I9GKjMReiaM29gjY", fallbackFreyaVoiceId: "zeynep" });
  });
});

describe("prompt üreticiler", () => {
  const baba = getScenario("zk-kritik-baba")!;
  const star = getScenario("sahne-star")!;
  it("karakter prompt'u senaryo alanlarını içerir", () => {
    const p = buildCharacterSystemPrompt(baba);
    for (const s of ["Elif", "34 yaşında", baba.character!.triggers.onJargon, baba.character!.hiddenInfo[0]!, "±25", "Yalnızca şu JSON"]) {
      expect(p).toContain(s);
    }
  });
  it("uzun senaryo: karakter aklındaki soruları sırayla sorar, erken bitirmez", () => {
    const p = buildCharacterSystemPrompt(baba);
    expect(baba.durationMin).toBe(10);
    expect(baba.character!.questions!.length).toBeGreaterThanOrEqual(5);
    for (const q of baba.character!.questions!) expect(p).toContain(q);
    for (const h of baba.character!.hiddenInfo) expect(p).toContain(h);
    expect(p).toContain("Konuşmayı erken bitirme");
    expect(p).toContain("11 dakikayı aştıysa");
  });
  it("Sahne mülakatçısı bütün takip sorularını sırayla sorar", () => {
    const p = buildInterviewerSystemPrompt(star);
    expect(star.followUps!.length).toBeGreaterThanOrEqual(3);
    star.followUps!.forEach((q, i) => expect(p).toContain(`${i + 1}. ${q}`));
    expect(p).toContain("Konular bitmeden kapatma");
    // Gerçek bir mülakatçı: adını söyler, cevaba değinir, adayın adını kullanır, soruları okumaz.
    expect(buildInterviewerSystemPrompt(getScenario("sahne-star~kadin")!)).toContain("Zeynep Yıldız, İşe Alım Müdürü");
    expect(p).toContain("somut bir");
    expect(p).toContain("Hanım/Bey");
    expect(p).toContain("kelimesi kelimesine okuma");
  });
  it("senaryo süreleri (uzatılmış)", () => {
    expect(Object.fromEntries(SCENARIOS.map((s) => [s.id, s.durationMin]))).toEqual({
      "zk-kritik-baba": 10, "zk-ofkeli-ogul": 8, "sahne-tanit": 10, "sahne-star": 8, "sahne-cv": 12, "satis-b2b-yazilim": 10,
      "tr-bayram-haber": 8, "tr-galeri-pazarlik": 8, "tel-teslimat-gecikme": 6, "tel-klinik-arama": 6,
    });
  });
  it("satış müşterisi prompt'u: müşteri rolü, ürün gerçekleri, satışa özgü tetikleyiciler; hastane metni yok", () => {
    const satis = getScenario("satis-b2b-yazilim")!;
    const p = buildCharacterSystemPrompt(satis);
    expect(p).toContain("MÜŞTERİ rolü");
    expect(p).toContain("Operasyon Direktörü, Kuzey Lojistik");
    expect(p).toContain("ÜRÜN VE ŞİRKET GERÇEKLERİ");
    expect(p).toContain(satis.character!.triggers.onBluntNews);
    for (const q of satis.character!.questions!) expect(p).toContain(q);
    expect(p).not.toContain("hastane");
    expect(p).not.toContain("hastanın");
    expect(p).not.toContain("Tıbbi jargon");
  });
  it("satış değerlendirici prompt'u beş adımı, ürün bilgisini ve diyaloğu içerir", () => {
    const satis = getScenario("satis-b2b-yazilim")!;
    const p = buildSalesEvaluatorPrompt(satis, metrics, [{ speaker: "user", text: "Filonuzu nasıl yönetiyorsunuz?", t: 5_000 }]);
    for (const k of ["ACILIS", "IHTIYAC", "DEGER", "ITIRAZ", "KAPANIS", '"framework":"SATIS"', "Rotamatik", "[00:05] Kullanıcı: Filonuzu nasıl yönetiyorsunuz?"]) {
      expect(p).toContain(k);
    }
  });
  it("Zor Konuşma prompt'u hastane metnini korur", () => {
    expect(buildCharacterSystemPrompt(baba)).toContain("hastane eğitim simülasyonunda");
    expect(buildCharacterSystemPrompt(baba)).toContain("hastanın kızı");
  });
  it("Sahne senaryosunda mülakatçı prompt'u kullanılır", () => {
    expect(buildCharacterSystemPrompt(star)).toBe(buildInterviewerSystemPrompt(star));
    expect(buildInterviewerSystemPrompt(star)).toContain(star.question!);
  });
  it("değerlendirici prompt'ları metrikleri ve zaman damgalı diyaloğu içerir", () => {
    const dialogue = [{ speaker: "user" as const, text: "Merhaba", t: 65_000 }];
    const p = buildSpikesEvaluatorPrompt(baba, metrics, dialogue);
    expect(p).toContain('"wpm":110');
    expect(p).toContain("[01:05] Kullanıcı: Merhaba");
    expect(buildStageEvaluatorPrompt(star, metrics, dialogue)).toContain('"framework":"STAR"');
  });
  it("yardımcılar", () => {
    expect(mmss(125_400)).toBe("02:05");
    expect(formatDialogue([{ speaker: "character", text: "Selam", t: 0 }], "Elif")).toBe("[00:00] Elif: Selam");
    expect(historyToMessages([{ speaker: "character", text: "Ne?", t: 0, emotion: "sokta", mood: 30 }])[0]).toEqual({
      role: "assistant", content: '{"emotion":"sokta","intensity":0.5,"mood":30,"clip":null,"text":"Ne?","end":false}',
    });
  });
  it("rolden çıkma ifadeleri yakalanır", () => {
    expect(breaksRole("Ben bir yapay zekâ modeliyim.")).toBe(true);
    expect(breaksRole("Babam nasıl?")).toBe(false);
  });
});

describe("config", () => {
  it("eşikler spesifikasyonla aynı", () => {
    expect(THRESHOLDS.wpm["zor-konusma"]).toEqual({ min: 90, max: 130 });
    expect(THRESHOLDS.wpm.sahne).toEqual({ min: 110, max: 150 });
    expect(THRESHOLDS.longPauseSec).toBe(2);
    expect(THRESHOLDS.interruptionToleranceMs).toBe(300);
    expect(THRESHOLDS.evidenceSimilarity).toBe(0.85);
  });
  it("env okunur, varsayılanlar uygulanır", () => {
    const old = process.env.FREYA_TURN_SETTLE_MS;
    process.env.FREYA_TURN_SETTLE_MS = "";
    expect(serverConfig.freyaTurnSettleMs()).toBe(700);
    process.env.FREYA_TURN_SETTLE_MS = "500";
    expect(serverConfig.freyaTurnSettleMs()).toBe(500);
    if (old === undefined) delete process.env.FREYA_TURN_SETTLE_MS;
    else process.env.FREYA_TURN_SETTLE_MS = old;
  });
});

describe("konuşmayı kim başlatır", () => {
  it("Sahne'de mülakatçı, Zor Konuşma ve Satış'ta kullanıcı başlar", async () => {
    const { firstSpeaker } = await import("@/lib/labels");
    expect(firstSpeaker(getScenario("sahne-tanit")!)).toMatchObject({ who: "character", title: "Önce Mülakatçı konuşacak" });
    expect(firstSpeaker(getScenario("zk-kritik-baba")!)).toMatchObject({ who: "user", title: "Önce siz konuşacaksınız" });
    expect(firstSpeaker(getScenario("satis-b2b-yazilim")!).detail).toContain("şirketinizi");
  });
  it("Kendinizi tanıtın: 10 dk, 9 takip sorusu, son soru adayın sorusu", () => {
    const s = getScenario("sahne-tanit")!;
    expect(s.durationMin).toBe(10);
    expect(s.followUps).toHaveLength(9);
    expect(s.followUps!.at(-1)).toContain("sormak istediğiniz");
    expect(buildInterviewerSystemPrompt(s)).toContain("ayrıntı uydurma");
  });
});

describe("karakter görselleri", () => {
  it("dosya adı ASCII: Mülakatçı → mulakatci, Elif → elif", async () => {
    const { avatarSlug } = await import("@/lib/labels");
    expect(avatarSlug("Mülakatçı")).toBe("mulakatci");
    expect(avatarSlug("Elif")).toBe("elif");
  });
  it("mülakatçının sentetik fotoğrafı var", async () => {
    const { existsSync } = await import("node:fs");
    expect(existsSync("public/characters/mulakatci-sakin.webp")).toBe(true);
  });
});
