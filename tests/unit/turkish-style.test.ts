// Türkçeye özgü metrikler: plaza dili ve hitap.
import { describe, expect, it } from "vitest";
import { computePlaza, findPlazaInSentence } from "@/lib/metrics/plaza";
import { addressMarks, addressVerdict, computeAddress } from "@/lib/metrics/address";
import type { DialogueLine } from "@/lib/types";

const user = (text: string, t = 1000): DialogueLine => ({ speaker: "user", text, t });
const terms = (s: string) => findPlazaInSentence(s).map((f) => f.term);

describe("plaza dili", () => {
  it("ekli ve büyük harfli İngilizce iş kelimelerini yakalar, Türkçe karşılığını verir", () => {
    expect(terms("Toplantıyı yarına setleyelim, sonra feedback veririm.")).toEqual(["setlemek", "feedback"]);
    expect(terms("Deadline'ı kaçırmamak için ASAP check ettim.").sort()).toEqual(["ASAP", "check etmek", "deadline"]);
    expect(terms("Insight'ları highlight ettim.").sort()).toEqual(["highlight", "insight"]);
    expect(terms("Ekipte aksiyon aldım ve süreci follow ettim.").sort()).toEqual(["aksiyon almak", "follow etmek"]);
    // Ses tanımanın duyduğu gibi yazdığı biçimler
    expect(terms("Hocadan fidbek aldım, dedlayne yetiştirdik.").sort()).toEqual(["deadline", "feedback"]);
    const [f] = computePlaza([user("Bunu sizinle share edeyim.", 12_000)]);
    expect(f).toMatchObject({ term: "share etmek", alternative: "paylaşmak", at: 12 });
  });

  it("Türkçe kelimeleri plaza sanmaz", () => {
    for (const s of [
      "Mitinge gitmedim, teamül böyle.", "Çekirdek ekip toplandı.", "Seti kurduk, setleri taşıdık.",
      "Taşkın riski vardı.", "Kahve içip konuştuk.", "Geri bildirim aldım ve teslim tarihine yetiştirdik.",
    ]) expect(terms(s), s).toEqual([]);
  });

  it("yalnızca kullanıcı satırları taranır", () => {
    expect(computePlaza([{ speaker: "character", text: "Feedback verir misiniz?", t: 0 }])).toEqual([]);
  });
});

describe("hitap", () => {
  it("siz ve sen işaretlerini sayar; 3. kişi emir ('gelsin', 'yapmasın') sen sayılmaz", () => {
    expect(addressMarks("Size bir soru sorabilir miyim, ne düşünüyorsunuz?")).toEqual({ siz: 2, sen: 0 });
    expect(addressMarks("Sen ne düşünüyorsun, katılıyor musun?")).toEqual({ siz: 0, sen: 3 });
    expect(addressMarks("Ekip gelsin, kimse yapmasın diye beklemeyin.")).toEqual({ siz: 0, sen: 0 });
  });

  it("siz–sen karışınca uyarır", () => {
    const a = computeAddress([user("Sizin şirketinizi çok beğeniyorum."), user("Peki sen burada ne kadar süredir çalışıyorsun?")]);
    expect(addressVerdict(a)).toBe("karisik");
    expect(a.issues.map((i) => i.kind)).toEqual(["sen"]);
  });

  it("Türkçe hitap: 'Ayşe Hanım' doğru; yalın ad, soyadla 'Korkmaz Hanım', 'Bayan Korkmaz' ve 'abla' uyarılır", () => {
    const cp = { name: "Ayşe Korkmaz", honorific: "Hanım" as const };
    const ok = computeAddress([user("Teşekkür ederim Ayşe Hanım, sorunuz için.")], cp);
    expect(ok.honorific).toBe(1);
    expect(ok.issues).toEqual([]);
    const bad = computeAddress([
      user("Ayşe, şöyle anlatayım."),
      user("Korkmaz Hanım, bunu da ekleyeyim."),
      user("Bayan Korkmaz, teşekkürler."),
      user("Abla çok sağ ol."),
    ], cp);
    expect(bad.issues.map((i) => i.kind)).toEqual(["yalin-ad", "soyad", "bay-bayan", "samimi"]);
    expect(bad.issues[0]!.tip).toContain("Ayşe Hanım");
  });

  it("karşıdakinin adı sıradan bir kelimeyse (Can) küçük harfli kelime ad sayılmaz", () => {
    const a = computeAddress([user("Canlı bir ortamdı, can sıkıcı değildi."), user("Can Bey, teşekkürler.")], { name: "Can Özkan", honorific: "Bey" });
    expect(a.issues).toEqual([]);
    expect(a.honorific).toBe(1);
  });
});

describe("canlı koç: konuşurken anlık uyarı", async () => {
  const { liveNudge, COACH_STEPS } = await import("@/lib/agents/coach-live");
  it("plaza dili > sen > dolgu > uzun konuşma; temiz cümlede susar", () => {
    expect(liveNudge("Bunu size feedback olarak")).toMatchObject({ kind: "plaza", text: expect.stringContaining("geri bildirim") });
    expect(liveNudge("Peki sen ne düşünüyorsun")).toMatchObject({ kind: "hitap" });
    expect(liveNudge("Yani şey ıı yani projede")).toMatchObject({ kind: "dolgu", text: expect.stringContaining("yani") });
    expect(liveNudge("kelime ".repeat(100))).toMatchObject({ kind: "uzun" });
    expect(liveNudge("kelime ".repeat(100), { stage: true })).toBeNull(); // mülakatta cevaplar daha uzun olabilir
    expect(liveNudge("Projede ekibi ben yönettim ve teslim tarihine yetiştirdik.")).toBeNull();
  });
  it("her çerçevenin adımları var", () => {
    for (const f of ["SPIKES", "SATIS", "STAR", "SUNUM"] as const) expect(COACH_STEPS[f].length).toBeGreaterThanOrEqual(4);
  });
});
