// Karneyi indirilebilir PDF'e çevirir (pdf-lib). Ekrandaki karnenin sırasını izler:
// Noto Sans'ta ✓ ↗ → ≥ gibi semboller yok (kutu çıkar); metinde kullanılmaz.
// başlık ve bilgiler → üç ana fikir → adımlar → özet → ölçümler → öneriler. Transkript PDF'iyle aynı yazı tipi ve renkler.
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { Evaluation, Scenario, Session, StepStatus } from "@/lib/types";
import { MODE_LABEL, STATUS_LABEL, fmtSec, mmssFromSec } from "@/lib/labels";
import { THRESHOLDS } from "@/lib/config";
import { wpmLabel } from "@/lib/metrics/wpm";
import { isUnsupported } from "@/lib/evidence";
import { highlightsOf } from "@/lib/report-highlights";
import { compareRatings, systemScore } from "@/lib/self-rating";
import { GAZE_IMPORTANCE_LABEL, GAZE_WEIGHT } from "@/lib/scenarios/gaze-importance";
import { A4, C, M, loadFonts, roundRect, wrapText, type Color } from "./transcript";

const STAR_LABEL = { S: "Durum", T: "Görev", A: "Eylem", R: "Sonuç" } as const;
const WPM_TEXT = { yavas: "yavaş", ideal: "ideal", hizli: "hızlı" } as const;

const STATUS_RGB: Record<StepStatus | "kanitsiz", Color> = {
  yapildi: rgb(0.2, 0.6, 0.3),
  kismen: rgb(0.82, 0.55, 0.1),
  yapilmadi: rgb(0.85, 0.25, 0.2),
  kanitsiz: rgb(0.6, 0.6, 0.62),
};
const BOX = {
  good: { bg: rgb(0.92, 0.98, 0.95), ink: rgb(0.02, 0.3, 0.2) },
  gap: { bg: rgb(1, 0.97, 0.9), ink: rgb(0.47, 0.25, 0.03) },
  tryLine: { bg: rgb(0.95, 0.93, 0.88), ink: C.ink },
};

export interface ReportPdfInput {
  session: Session;
  scenario?: Scenario;
  /** Eğitmen düzeltmeleri uygulanmış değerlendirme. */
  evaluation: Evaluation;
  /** Kullanıcının öz değerlendirmesi (1–5), tarayıcıda tutulur; verilmezse PDF'te yer almaz. */
  self?: number | null;
}

interface StepRow { label: string; status: StepStatus; unsupported: boolean; quotes: string[]; comment: string }

function stepRows(e: Evaluation): { title: string; rows: StepRow[] } | null {
  const q = (ev: { quote: string }[]) => ev.map((x) => x.quote).filter(Boolean);
  if (e.spikes) return { title: "SPIKES adımları", rows: e.spikes.map((s) => ({ label: s.label, status: s.status, unsupported: isUnsupported(s), quotes: q(s.evidence), comment: s.comment })) };
  if (e.sales) return { title: "Satış adımları", rows: e.sales.map((s) => ({ label: s.label, status: s.status, unsupported: isUnsupported(s), quotes: q(s.evidence), comment: s.comment })) };
  if (e.star) return { title: "STAR", rows: e.star.map((s) => ({ label: STAR_LABEL[s.key], status: s.present, unsupported: isUnsupported(s), quotes: q(s.evidence), comment: s.comment })) };
  return null;
}

export async function reportPdf({ session, scenario, evaluation: ev, self }: ReportPdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const title = scenario?.title ?? session.scenarioId;
  pdf.setTitle(`Karne · ${title}`);
  pdf.setCreator("Prova");
  const [regBytes, boldBytes] = await loadFonts();
  const reg = await pdf.embedFont(regBytes, { subset: false });
  const bold = await pdf.embedFont(boldBytes, { subset: false });

  const W = A4.w - 2 * M;
  const bottom = M + 24;
  let page: PDFPage = pdf.addPage([A4.w, A4.h]);
  let y = 0;

  const newPage = () => {
    page = pdf.addPage([A4.w, A4.h]);
    y = A4.h - M;
  };
  /** h kadar yer yoksa yeni sayfa. */
  const need = (h: number) => {
    if (y - h < bottom) newPage();
  };
  const lines = (text: string, font: PDFFont, size: number, width: number) => wrapText(text, width, (s) => font.widthOfTextAtSize(s, size));
  const drawLines = (rows: string[], x: number, font: PDFFont, size: number, lh: number, color: Color) => {
    for (const r of rows) {
      page.drawText(r, { x, y: y - size, size, font, color });
      y -= lh;
    }
  };
  const section = (label: string) => {
    need(40);
    y -= 22;
    page.drawText(label.toLocaleUpperCase("tr-TR"), { x: M, y, size: 8, font: bold, color: C.muted });
    y -= 7;
    page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 0.6, color: C.line });
    y -= 12;
  };
  /** Renkli kutu: küçük başlık + gövde (+ isteğe bağlı alt not). Sayfaya bölünmez. */
  const box = (head: string, body: string, colors: { bg: Color; ink: Color }, opts: { bodyBold?: boolean; note?: string } = {}) => {
    const pad = 14;
    const bodyFont = opts.bodyBold ? bold : reg;
    const bodyRows = lines(body, bodyFont, 10.5, W - 2 * pad);
    const noteRows = opts.note ? lines(opts.note, reg, 8.5, W - 2 * pad) : [];
    const h = pad + 12 + 6 + bodyRows.length * 15 + (noteRows.length ? 4 + noteRows.length * 12 : 0) + pad - 4;
    need(h + 8);
    roundRect(page, M, y, W, h, 10, colors.bg);
    const top = y;
    y -= pad;
    page.drawText(head.toLocaleUpperCase("tr-TR"), { x: M + pad, y: y - 8, size: 8, font: bold, color: colors.ink });
    y -= 18;
    drawLines(bodyRows, M + pad, bodyFont, 10.5, 15, colors.ink);
    if (noteRows.length) {
      y -= 4;
      drawLines(noteRows, M + pad, reg, 8.5, 12, C.muted);
    }
    y = top - h - 8;
  };
  /** Bilgi kartı: n sütunlu, küçük etiket + değer. */
  const infoGrid = (items: { label: string; value: string; color?: Color }[], cols: number, big = false) => {
    if (!items.length) return;
    const rowH = big ? 46 : 32;
    const rows = Math.ceil(items.length / cols);
    const h = 14 + rows * rowH;
    need(h + 8);
    roundRect(page, M, y, W, h, 10, C.card);
    items.forEach((m, i) => {
      const cx = M + 16 + (i % cols) * (W / cols);
      const cy = y - 22 - Math.floor(i / cols) * rowH;
      if (big) {
        page.drawText(m.value, { x: cx, y: cy - 6, size: 18, font: bold, color: m.color ?? C.ink });
        const lab = lines(m.label, reg, 8, W / cols - 24)[0] ?? "";
        page.drawText(lab, { x: cx, y: cy - 20, size: 8, font: reg, color: C.muted });
      } else {
        page.drawText(m.label.toLocaleUpperCase("tr-TR"), { x: cx, y: cy, size: 7.5, font: bold, color: C.muted });
        page.drawText(m.value, { x: cx, y: cy - 13, size: 10.5, font: reg, color: m.color ?? C.ink });
      }
    });
    y -= h + 8;
  };

  // ---- Başlık şeridi ----
  const HEAD = 112;
  page.drawRectangle({ x: 0, y: A4.h - HEAD, width: A4.w, height: HEAD, color: C.ink });
  page.drawCircle({ x: M + 4, y: A4.h - 36, size: 4, color: C.white });
  page.drawText("PROVA", { x: M + 14, y: A4.h - 39.5, size: 9.5, font: bold, color: C.white });
  page.drawText("Karne", { x: M, y: A4.h - 72, size: 24, font: bold, color: C.white });
  const subRow = lines(title, reg, 12, W)[0] ?? "";
  page.drawText(subRow, { x: M, y: A4.h - 93, size: 12, font: reg, color: C.headSub });
  y = A4.h - HEAD - 20;

  // ---- Bilgiler ----
  const date = new Date(session.createdAt);
  const last = session.dialogue.at(-1);
  const sys = systemScore(ev, session.metrics);
  const approved = session.instructor?.approved;
  infoGrid(
    [
      { label: "Mod", value: `${MODE_LABEL[session.mode]} · ${session.inputMode === "voice" ? "sesli" : "yazılı"}` },
      { label: "Tarih", value: Number.isNaN(date.getTime()) ? session.createdAt : date.toLocaleString("tr-TR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" }) },
      { label: "Süre · tur", value: `${last ? mmssFromSec(last.t / 1000) : "—"} · ${session.dialogue.filter((l) => l.speaker === "user").length} tur` },
      {
        label: "Eğitmen",
        value: approved ? (session.instructor?.by ? `${session.instructor.by} onayladı` : "Onaylandı") : "Onay bekliyor",
        color: approved ? STATUS_RGB.yapildi : STATUS_RGB.kismen,
      },
    ],
    2,
  );

  // ---- Puan: sistem + öz değerlendirme ----
  if (sys !== null) {
    const items = [{ label: "karnenin puanı", value: `${sys}/5` }];
    if (self) items.unshift({ label: "senin hissin", value: `${self}/5` });
    infoGrid(items, items.length, true);
    if (self) {
      const c = compareRatings(self, sys);
      need(40);
      page.drawText(c.title, { x: M, y: y - 11, size: 11, font: bold, color: C.ink });
      y -= 17;
      drawLines(lines(c.body, reg, 9.5, W), M, reg, 9.5, 13, C.muted);
    }
  }

  // ---- Üç ana fikir ----
  const h = highlightsOf(ev, session.metrics);
  if (h.good || h.gap || h.tryLine) {
    section("Bu provanın özeti");
    if (h.good) box("İyi yaptığınız", h.good, BOX.good);
    if (h.gap) box(`En önemli eksik · ${h.gap.label}`, h.gap.comment, BOX.gap);
    if (h.tryLine) box("Bir dahaki provada deneyin", `“${h.tryLine.better}”`, BOX.tryLine, { bodyBold: true, note: h.tryLine.why });
  }

  // ---- Adımlar ----
  const steps = stepRows(ev);
  if (steps) {
    section(steps.title);
    for (const s of steps.rows) {
      const tag = s.unsupported ? "kanıtsız" : STATUS_LABEL[s.status];
      const tagColor = STATUS_RGB[s.unsupported ? "kanitsiz" : s.status];
      const textX = M + 18;
      const tw = W - 18;
      const quoteRows = s.quotes.flatMap((qt) => lines(`“${qt}”`, reg, 9.5, tw - 10));
      const commentRows = s.comment ? lines(s.comment, reg, 9.5, tw) : [];
      const rowH = 16 + quoteRows.length * 13 + commentRows.length * 13 + 10;
      need(Math.min(rowH, 120));
      page.drawCircle({ x: M + 5, y: y - 6, size: 4, color: tagColor });
      page.drawText(s.label, { x: textX, y: y - 10, size: 10.5, font: bold, color: C.ink });
      page.drawText(`  ·  ${tag}`, { x: textX + bold.widthOfTextAtSize(s.label, 10.5), y: y - 10, size: 9.5, font: bold, color: tagColor });
      y -= 17;
      for (const r of quoteRows) {
        need(13);
        page.drawLine({ start: { x: textX + 1, y: y + 1 }, end: { x: textX + 1, y: y - 12 }, thickness: 1.5, color: C.line });
        page.drawText(r, { x: textX + 9, y: y - 9.5, size: 9.5, font: reg, color: C.ink });
        y -= 13;
      }
      for (const r of commentRows) {
        need(13);
        page.drawText(r, { x: textX, y: y - 9.5, size: 9.5, font: reg, color: C.muted });
        y -= 13;
      }
      y -= 8;
    }
  }
  if (ev.structure) {
    const st = ev.structure;
    section("Yapı");
    infoGrid(
      (["intro", "body", "conclusion"] as const).map((k) => ({
        label: k === "intro" ? "Giriş" : k === "body" ? "Gelişme" : "Sonuç",
        value: STATUS_LABEL[st[k]],
        color: STATUS_RGB[st[k]],
      })),
      3,
    );
    const t = `${st.answeredQuestion ? "Soruya cevap verildi." : "Soru tam cevaplanmadı."} ${st.comment}`.trim();
    const rows = lines(t, reg, 9.5, W);
    need(rows.length * 13);
    drawLines(rows, M, reg, 9.5, 13, C.ink);
  }

  // ---- Genel özet ----
  if (ev.summary || ev.strengths.length) {
    section("Özet");
    if (ev.summary) {
      const rows = lines(ev.summary, reg, 10.5, W);
      for (const r of rows) {
        need(15);
        page.drawText(r, { x: M, y: y - 10.5, size: 10.5, font: reg, color: C.ink });
        y -= 15;
      }
    }
    for (const s of ev.strengths) {
      const rows = lines(s, reg, 9.5, W - 14);
      need(rows.length * 13 + 4);
      y -= 4;
      page.drawText("•", { x: M + 2, y: y - 9.5, size: 9.5, font: bold, color: C.muted });
      drawLines(rows, M + 14, reg, 9.5, 13, C.muted);
    }
  }

  // ---- Ölçümler ----
  const m = session.metrics;
  const measured = m.measured;
  const tiles: { label: string; value: string; color?: Color }[] = [];
  const warn = STATUS_RGB.yapilmadi;
  if (measured) tiles.push({ label: `kelime/dk · ${WPM_TEXT[wpmLabel(m.wpm, THRESHOLDS.wpm[session.mode])]}`, value: String(m.wpm) });
  tiles.push({
    label: measured ? "dolgu/dk" : "dolgu (toplam)",
    value: measured ? fmtSec(m.fillers.perMin) : String(m.fillers.total),
    color: m.fillers.perMin > THRESHOLDS.fillersPerMinHigh ? warn : undefined,
  });
  if (measured && session.mode !== "sahne") tiles.push({ label: session.mode === "satis" ? "sözünü kesme" : "araya girme", value: String(m.interruptions?.count ?? 0), color: (m.interruptions?.count ?? 0) > 0 ? warn : undefined });
  if (measured) tiles.push({ label: "uzun duraklama (> 2 sn)", value: String(m.longPauses.count) });
  if (measured && m.silenceTolerance?.afterEmotionalTurns.length) tiles.push({ label: `duygudan sonra bekleme · hedef ${THRESHOLDS.silence.rushedBelowSec}+ sn`, value: `${fmtSec(m.silenceTolerance.avgSec)} sn` });
  if (session.mode === "zor-konusma") tiles.push({ label: "tıbbi jargon", value: String(m.jargon?.length ?? 0), color: (m.jargon?.length ?? 0) > 0 ? warn : undefined });
  if (m.gaze && m.gaze.importance !== "yok") {
    const imp = m.gaze.importance ?? "normal";
    tiles.push({
      label: `göz teması · ${GAZE_IMPORTANCE_LABEL[imp]}`,
      value: `%${Math.round(m.gaze.atCameraRatio * 100)}`,
      color: GAZE_WEIGHT[imp] >= 1 && m.gaze.atCameraRatio < THRESHOLDS.gazeWarnBelow ? warn : undefined,
    });
  }
  if (m.monotony) tiles.push({ label: `ton · ${fmtSec(m.monotony.semitoneStd)} semiton`, value: m.monotony.label.replace("canli", "canlı") });
  section("Ölçümler");
  infoGrid(tiles, 3, true);
  const topFiller = Object.entries(m.fillers.byWord).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const notes = [
    ...(topFiller.length ? [`En sık dolgu: ${topFiller.map(([w, n]) => `“${w}” ${n}`).join(", ")}`] : []),
    ...(!measured ? ["Yazılı mod: zamana dayalı metrikler ölçülmedi."] : []),
    ...(m.approximate ? ["Zaman metrikleri yaklaşık (tur bazında) hesaplandı."] : []),
  ];
  for (const n of notes) {
    const rows = lines(n, reg, 9, W);
    need(rows.length * 12);
    drawLines(rows, M, reg, 9, 12, C.muted);
  }

  // ---- Jargon ----
  if (ev.jargonReview?.length) {
    section("Jargon yerine");
    for (const j of ev.jargonReview) {
      need(14);
      const left = `${j.term}  →  `;
      page.drawText(left, { x: M, y: y - 10, size: 10, font: bold, color: C.ink });
      const rows = lines(j.plainAlternative, reg, 10, W - bold.widthOfTextAtSize(left, 10));
      const x0 = M + bold.widthOfTextAtSize(left, 10);
      drawLines(rows, x0, reg, 10, 14, C.ink);
    }
  }

  // ---- Öneriler ----
  if (ev.suggestions.length) {
    section("Şöyle de söyleyebilirdiniz");
    for (const s of ev.suggestions) {
      const pad = 12;
      const orig = s.original ? lines(`Siz: “${s.original}”`, reg, 9.5, W - 2 * pad) : [];
      const better = lines(`Öneri: “${s.better}”`, bold, 10.5, W - 2 * pad);
      const why = s.why ? lines(s.why, reg, 8.5, W - 2 * pad) : [];
      const hBox = pad + orig.length * 13 + (orig.length ? 4 : 0) + better.length * 15 + (why.length ? 3 + why.length * 12 : 0) + pad - 4;
      need(hBox + 8);
      roundRect(page, M, y, W, hBox, 10, C.card);
      const top = y;
      y -= pad;
      drawLines(orig, M + pad, reg, 9.5, 13, C.muted);
      if (orig.length) y -= 4;
      drawLines(better, M + pad, bold, 10.5, 15, C.ink);
      if (why.length) {
        y -= 3;
        drawLines(why, M + pad, reg, 8.5, 12, C.muted);
      }
      y = top - hBox - 8;
    }
  }

  // ---- Eğitmen notu ----
  if (session.instructor?.note) {
    section("Eğitmen notu");
    box(session.instructor.by ?? "Eğitmen", session.instructor.note, { bg: C.me, ink: C.ink });
  }

  // ---- Alt bilgi ----
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const label = `${i + 1} / ${pages.length}`;
    p.drawLine({ start: { x: M, y: M / 2 + 13 }, end: { x: A4.w - M, y: M / 2 + 13 }, thickness: 0.5, color: C.line });
    p.drawText(label, { x: A4.w - M - reg.widthOfTextAtSize(label, 8), y: M / 2, size: 8, font: reg, color: C.muted });
    p.drawText("Prova · karne · eğitim amaçlıdır; son değerlendirme eğitmene aittir", { x: M, y: M / 2, size: 8, font: reg, color: C.muted });
  });
  return pdf.save();
}
