import { describe, expect, it } from "vitest";
import { contentDisposition, transcriptDoc, transcriptFileName, wrapText } from "@/lib/export/transcript";
import type { Session } from "@/lib/types";

// Her harf 1 birim genişlik: sarma mantığını yazı tipinden bağımsız sınamak için
const measure = (s: string) => [...s].length;

function rng(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe("wrapText", () => {
  it("kısa metin tek satır kalır", () => {
    expect(wrapText("Merhaba Elif", 40, measure)).toEqual(["Merhaba Elif"]);
  });

  it("satırlar kelime sınırından bölünür ve genişliği aşmaz", () => {
    expect(wrapText("bir iki üç dört beş", 8, measure)).toEqual(["bir iki", "üç dört", "beş"]);
  });

  it("genişlikten uzun kelime harf harf bölünür", () => {
    expect(wrapText("çokçokçokuzun", 5, measure)).toEqual(["çokço", "kçoku", "zun"]);
  });

  it("satır sonları korunur", () => {
    expect(wrapText("a\nb", 10, measure)).toEqual(["a", "b"]);
  });

  it("özellik: rastgele metinlerde hiçbir satır genişliği aşmaz ve kelimeler sırasıyla korunur", () => {
    const r = rng(42);
    const alphabet = "abcçdefgğhıijklmnoöprsştuüvyz";
    for (let n = 0; n < 300; n++) {
      const words = Array.from({ length: 1 + Math.floor(r() * 30) }, () =>
        Array.from({ length: 1 + Math.floor(r() * 14) }, () => alphabet[Math.floor(r() * alphabet.length)]).join(""),
      );
      const width = 4 + Math.floor(r() * 30);
      const lines = wrapText(words.join(" "), width, measure);
      for (const l of lines) expect(measure(l)).toBeLessThanOrEqual(width);
      // Bölünmüş uzun kelimeler dahil, boşluklar çıkarılınca metin aynı kalır
      expect(lines.join("").replace(/\s/g, "")).toBe(words.join(""));
    }
  });
});

describe("transcriptDoc", () => {
  const session = {
    id: "20261128-120000-abcdef", scenarioId: "zk-kritik-baba", mode: "zor-konusma", inputMode: "voice",
    createdAt: "2026-11-28T09:00:00.000Z",
    dialogue: [
      { speaker: "user", text: "Merhaba, ben Ayşe.", t: 1000 },
      { speaker: "character", text: "Babam nasıl?", t: 4200, emotion: "endiseli" },
      { speaker: "user", text: "Şöyle oturalım mı?", t: 65000 },
    ],
  } as unknown as Session;

  it("konuşanları, zamanları ve duyguyu yazar", () => {
    const d = transcriptDoc(session, "Yoğun bakımdaki baba", "Elif");
    expect(d.lines.map((l) => [l.who, l.time, l.isUser])).toEqual([
      ["Siz", "00:01", true],
      ["Elif (endişeli)", "00:04", false],
      ["Siz", "01:05", true],
    ]);
    expect(d.meta).toContain("Senaryo: Yoğun bakımdaki baba");
    expect(d.meta).toContain("Mod: Zor Konuşma · sesli");
    expect(d.meta).toContain("Süre: 01:05");
    expect(d.meta).toContain("Tur sayısı: 2");
    expect(d.meta.some((m) => m.startsWith("Tarih: 28 Kasım 2026"))).toBe(true);
  });

  it("boş konuşmada süre satırı yok", () => {
    const d = transcriptDoc({ ...session, dialogue: [] }, "x", "Elif");
    expect(d.lines).toEqual([]);
    expect(d.meta.some((m) => m.startsWith("Süre"))).toBe(false);
  });

});

describe("dosya adı", () => {
  // 10:53 UTC = 13:53 İstanbul
  const at = "2026-11-28T10:53:29.000Z";

  it("senaryo adı ve İstanbul saatiyle okunur ad; rastgele kimlik yok", () => {
    expect(transcriptFileName("Yoğun bakımdaki baba", at, "pdf")).toBe("Prova - Yoğun bakımdaki baba - 28.11.2026 13.53.pdf");
    expect(transcriptFileName("Yoğun bakımdaki baba", at, "docx")).toBe("Prova - Yoğun bakımdaki baba - 28.11.2026 13.53.docx");
  });

  it("Windows'ta yasak karakterler atılır, boş başlık yerine 'Transkript'", () => {
    expect(transcriptFileName('A/B: "C"?', at, "pdf")).toBe("Prova - A B C - 28.11.2026 13.53.pdf");
    expect(transcriptFileName("  ", at, "pdf")).toBe("Prova - Transkript - 28.11.2026 13.53.pdf");
  });

  it("tarih bozuksa tarihsiz ad", () => {
    expect(transcriptFileName("Sahne", "bozuk", "pdf")).toBe("Prova - Sahne.pdf");
  });

  it("Content-Disposition: ASCII yedek ad + Türkçe asıl ad; tarayıcı asıl adı geri çözer", () => {
    const name = "Prova - Yoğun bakımdaki baba - 28.11.2026 13.53.pdf";
    const h = contentDisposition(name);
    expect(h).toContain('filename="Prova - Yogun bakimdaki baba - 28.11.2026 13.53.pdf"');
    const encoded = /filename\*=UTF-8''(.+)$/.exec(h)![1]!;
    expect(decodeURIComponent(encoded)).toBe(name);
  });
});

describe("transcriptTxt", () => {
  it("başlık, bilgiler ve zaman damgalı satırları CRLF ile yazar", async () => {
    const { transcriptTxt } = await import("@/lib/export/transcript");
    const txt = transcriptTxt({
      title: "Konuşma transkripti",
      meta: ["Senaryo: Yoğun bakımdaki baba"],
      lines: [
        { who: "Siz", time: "00:04", text: "Merhaba", isUser: true },
        { who: "Elif (endişeli)", time: "00:05", text: "Babam nasıl?\nİyi mi?", isUser: false },
      ],
    });
    expect(txt.startsWith("KONUŞMA TRANSKRİPTİ\r\n")).toBe(true);
    expect(txt).toContain("Senaryo: Yoğun bakımdaki baba");
    expect(txt).toContain("[00:04] Siz:\r\n    Merhaba");
    expect(txt).toContain("[00:05] Elif (endişeli):\r\n    Babam nasıl?\r\n    İyi mi?");
    expect(txt).not.toMatch(/[^\r]\n/);
  });

  it("konuşma yoksa bunu yazar", async () => {
    const { transcriptTxt } = await import("@/lib/export/transcript");
    expect(transcriptTxt({ title: "T", meta: [], lines: [] })).toContain("Bu oturumda konuşma yok.");
  });
});
