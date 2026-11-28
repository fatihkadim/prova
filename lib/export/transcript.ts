// Konuşma transkriptini indirilebilir belgeye çevirir: PDF (pdf-lib) ve Word .docx (docx).
// Sunucuda çalışır (app/api/sessions/[id]/transcript). Türkçe karakterler için Noto Sans gömülür (assets/fonts, OFL).
import { promises as fs } from "node:fs";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { AlignmentType, Document, Packer, Paragraph, TextRun } from "docx";
import type { Session } from "@/lib/types";
import { EMOTION_LABEL, mmssFromSec } from "@/lib/labels";

export type TranscriptFormat = "pdf" | "docx";

export interface TranscriptLine { who: string; time: string; text: string; isUser: boolean }

export interface TranscriptDoc {
  title: string;
  meta: string[];
  lines: TranscriptLine[];
}

const MODE_LABEL = { "zor-konusma": "Zor Konuşma", sahne: "Sahne" } as const;

/** Belgenin içeriği: iki format da aynı satırları basar. */
export function transcriptDoc(session: Session, scenarioTitle: string, characterName: string): TranscriptDoc {
  const date = new Date(session.createdAt);
  const last = session.dialogue.at(-1);
  const meta = [
    `Senaryo: ${scenarioTitle}`,
    `Mod: ${MODE_LABEL[session.mode]} · ${session.inputMode === "voice" ? "sesli" : "yazılı"}`,
    `Tarih: ${Number.isNaN(date.getTime()) ? session.createdAt : date.toLocaleString("tr-TR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" })}`,
    ...(last ? [`Süre: ${mmssFromSec(last.t / 1000)}`] : []),
    `Tur sayısı: ${session.dialogue.filter((l) => l.speaker === "user").length}`,
  ];
  const lines = session.dialogue.map((l) => ({
    who: l.speaker === "user" ? "Siz" : `${characterName}${l.emotion ? ` (${EMOTION_LABEL[l.emotion].toLocaleLowerCase("tr-TR")})` : ""}`,
    time: mmssFromSec(l.t / 1000),
    text: l.text,
    isUser: l.speaker === "user",
  }));
  return { title: "Konuşma transkripti", meta, lines };
}

/** Okunur dosya adı: "Prova - <senaryo> - 28.11.2026 13.53.pdf". Windows'ta yasak karakterler (\/:*?"<>|) atılır. */
export function transcriptFileName(scenarioTitle: string, createdAt: string, format: TranscriptFormat): string {
  const d = new Date(createdAt);
  const when = Number.isNaN(d.getTime())
    ? ""
    : ` - ${d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" })} ${d
        .toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })
        .replace(":", ".")}`;
  const title = scenarioTitle.replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim() || "Transkript";
  return `Prova - ${title}${when}.${format}`;
}

const ASCII: Record<string, string> = { ç: "c", Ç: "C", ğ: "g", Ğ: "G", ı: "i", İ: "I", ö: "o", Ö: "O", ş: "s", Ş: "S", ü: "u", Ü: "U" };

/** Content-Disposition: eski tarayıcılar için ASCII ad + Türkçe karakterli asıl ad (RFC 6266 / 5987). */
export function contentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[çÇğĞıİöÖşŞüÜ]/g, (c) => ASCII[c]!).replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

// ---------- Word ----------

export async function transcriptDocx(doc: TranscriptDoc): Promise<Buffer> {
  const font = "Calibri";
  const children: Paragraph[] = [
    new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: doc.title, bold: true, size: 36, font })] }),
    ...doc.meta.map((m) => new Paragraph({ children: [new TextRun({ text: m, size: 20, color: "666666", font })] })),
    new Paragraph({ text: "" }),
  ];
  if (doc.lines.length === 0) {
    children.push(new Paragraph({ children: [new TextRun({ text: "Bu oturumda konuşma yok.", italics: true, font })] }));
  }
  for (const l of doc.lines) {
    children.push(
      new Paragraph({
        spacing: { before: 160 },
        alignment: AlignmentType.LEFT,
        children: [
          new TextRun({ text: l.who, bold: true, size: 22, font }),
          new TextRun({ text: `  ${l.time}`, size: 18, color: "888888", font }),
        ],
      }),
      new Paragraph({ children: [new TextRun({ text: l.text, size: 22, font })] }),
    );
  }
  const d = new Document({ creator: "Prova", title: doc.title, sections: [{ children }] });
  return Packer.toBuffer(d);
}

// ---------- PDF ----------

const A4 = { w: 595.28, h: 841.89 };
const M = 56; // kenar boşluğu

let fontCache: Promise<[Buffer, Buffer]> | null = null;
function loadFonts() {
  fontCache ??= Promise.all([
    fs.readFile(path.resolve(process.cwd(), "assets/fonts/NotoSans-Regular.ttf")),
    fs.readFile(path.resolve(process.cwd(), "assets/fonts/NotoSans-Bold.ttf")),
  ]);
  return fontCache;
}

/** Metni verilen genişliğe sığacak satırlara böler (kelime kelime; çok uzun kelimeyi harf harf). */
export function wrapText(text: string, width: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next) <= width) {
        line = next;
        continue;
      }
      if (line) out.push(line);
      if (measure(word) <= width) {
        line = word;
        continue;
      }
      let chunk = "";
      for (const ch of word) {
        if (measure(chunk + ch) > width && chunk) {
          out.push(chunk);
          chunk = "";
        }
        chunk += ch;
      }
      line = chunk;
    }
    out.push(line);
  }
  return out;
}

export async function transcriptPdf(doc: TranscriptDoc): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(doc.title);
  pdf.setCreator("Prova");
  const [regBytes, boldBytes] = await loadFonts();
  // subset: true bazı glifleri boş çiziyor (pdf-lib + Noto Sans); yazı tipinin tamamı gömülür.
  const reg = await pdf.embedFont(regBytes, { subset: false });
  const bold = await pdf.embedFont(boldBytes, { subset: false });

  const ink = rgb(0.07, 0.07, 0.08);
  const muted = rgb(0.42, 0.42, 0.45);
  const userBg = rgb(0.94, 0.94, 0.95);
  const width = A4.w - 2 * M;

  let page: PDFPage = pdf.addPage([A4.w, A4.h]);
  let y = A4.h - M;
  const ensure = (h: number) => {
    if (y - h < M) {
      page = pdf.addPage([A4.w, A4.h]);
      y = A4.h - M;
    }
  };
  const text = (s: string, x: number, size: number, font: PDFFont, color = ink) => page.drawText(s, { x, y, size, font, color });

  ensure(30);
  y -= 22;
  text(doc.title, M, 22, bold);
  y -= 12;
  for (const m of doc.meta) {
    y -= 15;
    text(m, M, 10, reg, muted);
  }
  y -= 14;
  page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 0.6, color: rgb(0.85, 0.85, 0.87) });
  y -= 10;

  if (doc.lines.length === 0) {
    y -= 18;
    text("Bu oturumda konuşma yok.", M, 11, reg, muted);
  }

  const size = 11;
  const lh = 16;
  for (const l of doc.lines) {
    const pad = l.isUser ? 10 : 0;
    const body = wrapText(l.text, width - 2 * pad, (s) => reg.widthOfTextAtSize(s, size));
    const blockH = 18 + body.length * lh + (l.isUser ? 12 : 4);
    // Sayfaya sığan blok bölünmez, bütün olarak sonraki sayfaya geçer; yalnız sayfadan uzun blok bölünür.
    ensure(Math.min(blockH, A4.h - 2 * M - 40) + 14);
    y -= 14;
    if (l.isUser) {
      const h = Math.min(blockH, y - M + 4);
      page.drawRectangle({ x: M, y: y - h + 4, width, height: h, color: userBg });
    }
    y -= 14;
    text(l.who, M + pad, 10.5, bold);
    page.drawText(l.time, { x: M + pad + bold.widthOfTextAtSize(l.who, 10.5) + 8, y, size: 9, font: reg, color: muted });
    for (const row of body) {
      if (y - lh < M) {
        page = pdf.addPage([A4.w, A4.h]);
        y = A4.h - M;
      }
      y -= lh;
      text(row, M + pad, size, reg);
    }
    if (l.isUser) y -= 8;
  }

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const label = `${i + 1} / ${pages.length}`;
    p.drawText(label, { x: A4.w - M - reg.widthOfTextAtSize(label, 8), y: M / 2, size: 8, font: reg, color: muted });
    p.drawText("Prova · konuşma transkripti", { x: M, y: M / 2, size: 8, font: reg, color: muted });
  });
  return pdf.save();
}
