// Konuşma transkriptini indirilebilir belgeye çevirir: PDF (pdf-lib), Word .docx (docx) ve düz metin .txt.
// Sunucuda çalışır (app/api/sessions/[id]/transcript). Türkçe karakterler için Noto Sans gömülür (assets/fonts, OFL).
import { promises as fs } from "node:fs";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { AlignmentType, Document, Packer, Paragraph, TextRun } from "docx";
import type { Emotion, Session } from "@/lib/types";
import { EMOTION_LABEL, mmssFromSec } from "@/lib/labels";

export type TranscriptFormat = "pdf" | "docx" | "txt";

/** who: "Siz" ya da "Elif (endişeli)"; name/emotion PDF balonları için ayrıca tutulur. */
export interface TranscriptLine { who: string; time: string; text: string; isUser: boolean; name?: string; emotion?: Emotion }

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
    name: l.speaker === "user" ? "Siz" : characterName,
    ...(l.speaker !== "user" && l.emotion ? { emotion: l.emotion } : {}),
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

// ---------- Düz metin ----------

/** Her yerde açılan sade metin: başlık, bilgiler, sonra "[00:12] Siz: ..." satırları. Windows Not Defteri için CRLF. */
export function transcriptTxt(doc: TranscriptDoc): string {
  const rule = "=".repeat(Math.max(doc.title.length, 32));
  const out = [doc.title.toLocaleUpperCase("tr-TR"), rule, ...doc.meta, ""];
  if (doc.lines.length === 0) out.push("Bu oturumda konuşma yok.");
  for (const l of doc.lines) out.push(`[${l.time}] ${l.who}:`, `    ${l.text.replace(/\r?\n/g, "\r\n    ")}`, "");
  out.push("—", "Prova · konuşma transkripti");
  return out.join("\r\n");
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

// Renkler (0–1 RGB). Ekrandaki tasarımla uyumlu, baskıda da okunur.
const C = {
  ink: rgb(0.07, 0.07, 0.09),
  muted: rgb(0.45, 0.46, 0.5),
  line: rgb(0.88, 0.88, 0.9),
  white: rgb(1, 1, 1),
  headSub: rgb(0.72, 0.73, 0.77),
  card: rgb(0.965, 0.965, 0.975),
  them: rgb(0.95, 0.95, 0.96),
  me: rgb(0.89, 0.93, 0.99),
  accent: rgb(0.16, 0.36, 0.75),
};
type Color = ReturnType<typeof rgb>;

const EMOTION_RGB: Record<Emotion, Color> = {
  sakin: rgb(0.16, 0.6, 0.55),
  rahatlamis: rgb(0.2, 0.6, 0.3),
  endiseli: rgb(0.82, 0.55, 0.1),
  uzgun: rgb(0.35, 0.45, 0.7),
  agliyor: rgb(0.45, 0.35, 0.75),
  ofkeli: rgb(0.85, 0.25, 0.2),
  sokta: rgb(0.55, 0.3, 0.55),
};

/** Köşeleri yuvarlatılmış dikdörtgen; (x, top) sol üst köşe. */
function roundRect(page: PDFPage, x: number, top: number, w: number, h: number, r: number, color: Color) {
  const rr = Math.min(r, w / 2, h / 2);
  const d = `M ${rr} 0 H ${w - rr} Q ${w} 0 ${w} ${rr} V ${h - rr} Q ${w} ${h} ${w - rr} ${h} H ${rr} Q 0 ${h} 0 ${h - rr} V ${rr} Q 0 0 ${rr} 0 Z`;
  page.drawSvgPath(d, { x, y: top, color, borderWidth: 0 });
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

  const width = A4.w - 2 * M;
  const bottom = M + 24; // alt bilgi çizgisinin üstü
  const meta = doc.meta.map((m) => {
    const i = m.indexOf(": ");
    return i > 0 ? { label: m.slice(0, i), value: m.slice(i + 2) } : { label: "", value: m };
  });
  const scenario = meta.find((m) => m.label === "Senaryo")?.value ?? "";

  // ---- Başlık şeridi (ilk sayfa) ----
  let page: PDFPage = pdf.addPage([A4.w, A4.h]);
  const HEAD = 112;
  page.drawRectangle({ x: 0, y: A4.h - HEAD, width: A4.w, height: HEAD, color: C.ink });
  page.drawCircle({ x: M + 4, y: A4.h - 36, size: 4, color: C.white });
  page.drawText("PROVA", { x: M + 14, y: A4.h - 39.5, size: 9.5, font: bold, color: C.white });
  page.drawText(doc.title, { x: M, y: A4.h - 72, size: 24, font: bold, color: C.white });
  if (scenario) page.drawText(scenario, { x: M, y: A4.h - 93, size: 12, font: reg, color: C.headSub });
  let y = A4.h - HEAD - 20;

  // ---- Bilgi kartı: iki sütun; küçük etiket, altında değer ----
  const info = meta.filter((m) => m.label !== "Senaryo");
  if (info.length) {
    const cols = 2;
    const rows = Math.ceil(info.length / cols);
    const cardH = 14 + rows * 32;
    roundRect(page, M, y, width, cardH, 10, C.card);
    info.forEach((m, i) => {
      const cx = M + 16 + (i % cols) * (width / cols);
      const cy = y - 22 - Math.floor(i / cols) * 32;
      if (m.label) page.drawText(m.label.toLocaleUpperCase("tr-TR"), { x: cx, y: cy, size: 7.5, font: bold, color: C.muted });
      page.drawText(m.value, { x: cx, y: cy - 13, size: 10.5, font: reg, color: C.ink });
    });
    y -= cardH + 22;
  }

  page.drawText("KONUŞMA", { x: M, y, size: 8, font: bold, color: C.muted });
  y -= 7;
  page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 0.6, color: C.line });
  y -= 8;

  const newPage = () => {
    page = pdf.addPage([A4.w, A4.h]);
    y = A4.h - M;
  };

  if (doc.lines.length === 0) {
    y -= 18;
    page.drawText("Bu oturumda konuşma yok.", { x: M, y, size: 11, font: reg, color: C.muted });
  }

  // ---- Mesaj balonları: karakter solda gri, siz sağda mavi ----
  const size = 10.5;
  const lh = 15;
  const padX = 12;
  const padY = 9;
  const labelH = 17;
  const maxBubble = width * 0.8;
  for (const l of doc.lines) {
    const body = wrapText(l.text, maxBubble - 2 * padX, (s) => reg.widthOfTextAtSize(s, size));
    const textW = Math.max(40, ...body.map((r) => reg.widthOfTextAtSize(r, size)));
    const bw = Math.min(maxBubble, textW + 2 * padX);
    const bx = l.isUser ? A4.w - M - bw : M;
    const fullH = labelH + body.length * lh + 2 * padY + 10;

    // Sayfaya sığan balon bölünmez, bütün olarak sonraki sayfaya geçer; sayfadan uzunsa bölünür.
    const fitsOnEmptyPage = fullH <= A4.h - M - bottom;
    if (y - (fitsOnEmptyPage ? fullH : labelH + lh + 2 * padY) < bottom) newPage();

    // Ad · duygu · zaman
    const parts: { s: string; font: PDFFont; color: Color; size: number }[] = [
      { s: l.name ?? l.who, font: bold, color: l.isUser ? C.accent : C.ink, size: 9.5 },
    ];
    if (l.emotion) parts.push({ s: `  ${EMOTION_LABEL[l.emotion]}`, font: bold, color: EMOTION_RGB[l.emotion], size: 8.5 });
    parts.push({ s: `  ${l.time}`, font: reg, color: C.muted, size: 8.5 });
    const labelW = parts.reduce((a, p) => a + p.font.widthOfTextAtSize(p.s, p.size), 0);
    let lx = l.isUser ? A4.w - M - labelW - 2 : M + 2;
    y -= 12;
    for (const p of parts) {
      page.drawText(p.s, { x: lx, y, size: p.size, font: p.font, color: p.color });
      lx += p.font.widthOfTextAtSize(p.s, p.size);
    }
    y -= 5;

    // Balon (sayfa sonuna gelirse parça parça)
    let i = 0;
    while (i < body.length) {
      const room = Math.max(1, Math.floor((y - bottom - 2 * padY) / lh));
      const chunk = body.slice(i, i + room);
      const h = chunk.length * lh + 2 * padY - 3;
      roundRect(page, bx, y, bw, h, 9, l.isUser ? C.me : C.them);
      let ty = y - padY - size + 1;
      for (const row of chunk) {
        page.drawText(row, { x: bx + padX, y: ty, size, font: reg, color: C.ink });
        ty -= lh;
      }
      y -= h;
      i += chunk.length;
      if (i < body.length) newPage();
    }
    y -= 10;
  }

  // ---- Alt bilgi ----
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const label = `${i + 1} / ${pages.length}`;
    p.drawLine({ start: { x: M, y: M / 2 + 13 }, end: { x: A4.w - M, y: M / 2 + 13 }, thickness: 0.5, color: C.line });
    p.drawText(label, { x: A4.w - M - reg.widthOfTextAtSize(label, 8), y: M / 2, size: 8, font: reg, color: C.muted });
    p.drawText("Prova · konuşma transkripti · eğitim amaçlıdır", { x: M, y: M / 2, size: 8, font: reg, color: C.muted });
  });
  return pdf.save();
}
