// INT-TRANSKRIPT: /api/sessions/<id>/transcript gerçek PDF ve Word dosyası üretir (Türkçe karakterler dahil).
import { inflateRawSync } from "node:zlib";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { GET } from "@/app/api/sessions/[id]/transcript/route";
import { saveSession } from "@/lib/storage";
import type { Session } from "@/lib/types";
import { INSTRUCTOR_COOKIE } from "./viewer";

/** .docx bir zip; merkez dizinden tek bir dosyayı okur (test için yeterli, ek bağımlılık yok). */
function readZipEntry(buf: Buffer, name: string): string | null {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let p = buf.readUInt32LE(eocd + 16);
  const count = buf.readUInt16LE(eocd + 10);
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extra = buf.readUInt16LE(p + 30);
    const comment = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const entry = buf.toString("utf8", p + 46, p + 46 + nameLen);
    if (entry === name) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      return (method === 8 ? inflateRawSync(data) : data).toString("utf8");
    }
    p += 46 + nameLen + extra + comment;
  }
  return null;
}

/** Tarayıcının göreceği asıl ad (filename*, UTF-8). */
const fileNameOf = (res: Response) => decodeURIComponent(/filename\*=UTF-8''(.+)$/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "");

const call = (id: string, format: string) =>
  // Eğitmen olarak: test kaydının sahibi yok (owner = NULL), yalnızca eğitmen görebilir.
  GET(new Request(`http://test/api/sessions/${id}/transcript?format=${format}`, { headers: { cookie: INSTRUCTOR_COOKIE } }), { params: Promise.resolve({ id }) });

const LONG_ID = "20261128-130000-uzun01";
const LINE = (i: number) => `${i}. tur: Çağrı, şöyle düşünüyorum; ığdır, İstanbul, ölçü, güneş.`;
let dir = "";

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "prova-transcript-"));
  process.env.SESSIONS_DIR = dir;
  const dialogue = Array.from({ length: 60 }, (_, i) => ({
    speaker: i % 2 ? "character" : "user",
    text: Array.from({ length: 1 + (i % 4) }, () => LINE(i + 1)).join(" "),
    t: i * 5000,
    ...(i % 2 ? { emotion: "endiseli" } : {}),
  }));
  await saveSession({ id: LONG_ID, scenarioId: "zk-kritik-baba", mode: "zor-konusma", inputMode: "voice", createdAt: new Date().toISOString(), dialogue } as unknown as Session);
});
afterAll(() => {
  delete process.env.SESSIONS_DIR;
  rmSync(dir, { recursive: true, force: true });
});

describe("INT-TRANSKRIPT", () => {
  it("PDF: indirilebilir, açılabilir, Türkçe yazı tipi gömülü, kopyalanabilir metin", async () => {
    const res = await call("demo", "pdf");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(fileNameOf(res)).toBe("Prova - Yoğun bakımdaki baba - 26.11.2026 01.35.pdf");
    const bytes = Buffer.from(await res.arrayBuffer());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    // Yazı tipi alt kümelenirse (subset) pdf-lib bazı harfleri boş çiziyor; testler metni yine bulur ama sayfa okunmaz.
    // Tam yazı tipi gömülü olduğunda dosya yüzlerce KB olur; alt küme birkaç on KB.
    expect(bytes.length).toBeGreaterThan(200_000);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe("Konuşma transkripti");
    // Nesneler sıkıştırılmış; yazı tiplerini PDF yapısından oku
    const fonts = pdf.context
      .enumerateIndirectObjects()
      .map(([, o]) => o)
      .filter((o): o is PDFDict => o instanceof PDFDict && o.get(PDFName.of("Type")) === PDFName.of("Font") && o.has(PDFName.of("ToUnicode")));
    const names = fonts.map((f) => String(f.get(PDFName.of("BaseFont"))));
    expect(names.some((n) => /NotoSans-Regular/.test(n))).toBe(true);
    expect(names.some((n) => /NotoSans-Bold/.test(n))).toBe(true);
  });

  it("Word: geçerli .docx, konuşanlar ve Türkçe metin birebir", async () => {
    const res = await call("demo", "docx");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(fileNameOf(res)).toBe("Prova - Yoğun bakımdaki baba - 26.11.2026 01.35.docx");
    const bytes = Buffer.from(await res.arrayBuffer());
    expect(bytes.subarray(0, 2).toString()).toBe("PK");
    const xml = readZipEntry(bytes, "word/document.xml")!;
    expect(xml).toContain("Konuşma transkripti");
    expect(xml).toContain("Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı?");
    expect(xml).toContain("Senaryo: Yoğun bakımdaki baba");
    expect(xml).toContain("Elif (endişeli)");
  });

  it("uzun konuşma PDF'te birden çok sayfaya taşar; Word'de 60 satırın hepsi var", async () => {
    const pdf = await PDFDocument.load(Buffer.from(await (await call(LONG_ID, "pdf")).arrayBuffer()));
    expect(pdf.getPageCount()).toBeGreaterThan(2);
    const xml = readZipEntry(Buffer.from(await (await call(LONG_ID, "docx")).arrayBuffer()), "word/document.xml")!;
    for (let i = 1; i <= 60; i++) expect(xml).toContain(LINE(i));
  });

  it("geçersiz format → 400, olmayan oturum → 404, kötü kimlik → 404", async () => {
    expect((await call("demo", "rtf")).status).toBe(400);
    expect((await call("20990101-000000-yokyok", "pdf")).status).toBe(404);
    expect((await call("../../etc", "pdf")).status).toBe(404);
  });
});
