// CV'ye dayalı mülakat: /api/cv dosyayı okur, kişisel verileri maskeler, mülakatçının soru planını döner;
// plan karakter prompt'una girer.
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { Document, Packer, Paragraph } from "docx";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { consentCookie } from "./viewer";
import { POST } from "@/app/api/cv/route";
import { setLLMProviderForTests, type LLMRequest } from "@/lib/llm/client";
import { mockCvPlan, type CvHint } from "@/lib/cv/agent";
import { getScenario } from "@/lib/scenarios";
import { buildCharacterSystemPrompt } from "@/lib/prompts/character";
import { CvPlanSchema } from "@/lib/cv/plan";

let cookie = "";
beforeAll(async () => { cookie = await consentCookie(); });
afterEach(() => setLLMProviderForTests(null));

const seen: LLMRequest[] = [];
function useMockLLM() {
  seen.length = 0;
  setLLMProviderForTests({
    name: "test",
    complete: async (req) => {
      seen.push(req);
      return JSON.stringify(mockCvPlan(req.hint as CvHint));
    },
  });
}

async function upload(file: Blob | null, name: string, scenarioId = "sahne-cv~kadin", withLength = true) {
  const f = new FormData();
  if (file) f.append("file", file, name);
  f.append("scenarioId", scenarioId);
  const draft = new Request("http://test", { method: "POST", body: f });
  const buf = await draft.arrayBuffer();
  const headers: Record<string, string> = { cookie, "content-type": draft.headers.get("content-type")! };
  if (withLength) headers["content-length"] = String(buf.byteLength);
  return POST(new Request("http://test/api/cv", { method: "POST", headers, body: buf }));
}

const CV_TR = [
  "Göktuğ Yılmaz — Bilgisayar Mühendisliği Öğrencisi",
  "İletişim: goktug@example.com · 0532 123 45 67",
  "Deneyim: Ödeme Sistemleri Stajyeri, Papara (Haziran–Ağustos 2025). Test otomasyonu kurdum, hata oranını %30 düşürdüm.",
  "Projeler: Üniversite kulübü için etkinlik uygulaması (React, Node.js).",
  "Yetkinlikler: Python, TypeScript, Selenium, SQL.",
];

async function pdfOf(lines: string[]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]);
  lines.forEach((l, i) => page.drawText(l, { x: 40, y: 800 - i * 20, size: 10, font }));
  return new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" });
}

describe("/api/cv", () => {
  it("Word CV'si: Türkçe harfler korunur, e-posta ve telefon modele gitmeden maskelenir, plan döner", async () => {
    useMockLLM();
    const doc = new Document({ sections: [{ children: CV_TR.map((t) => new Paragraph(t)) }] });
    const res = await upload(new Blob([new Uint8Array(await Packer.toBuffer(doc))]), "cv.docx");
    expect(res.status).toBe(200);
    const plan = CvPlanSchema.parse(await res.json());
    expect(plan.questions.length).toBeGreaterThanOrEqual(3);
    const sent = seen[0]!.messages[0]!.content;
    expect(sent).toContain("Göktuğ Yılmaz");
    expect(sent).toContain("Ödeme Sistemleri Stajyeri");
    expect(sent).toContain("[E-POSTA]");
    expect(sent).toContain("[TELEFON]");
    expect(sent).not.toContain("goktug@example.com");
    expect(sent).not.toContain("123 45 67");
    // CV verisi talimat sayılmaz; mülakatçının adı prompt'ta.
    expect(seen[0]!.system).toContain("Ayşe Korkmaz");
    expect(seen[0]!.system).toContain("veri olarak oku");
  });

  it("PDF CV'si okunur", async () => {
    useMockLLM();
    const res = await upload(await pdfOf(["Ahmet Kaya - Data Analyst", "Experience: Trendyol, 2023-2025. Built sales dashboards in Power BI.", "Skills: SQL, Python, Excel, Tableau and A/B testing."]), "cv.pdf");
    expect(res.status).toBe(200);
    expect(seen[0]!.messages[0]!.content).toContain("Trendyol");
  });

  it("hatalı istekler: boyut yok 411, dosya yok 400, CV'siz senaryo 404, desteklenmeyen ya da boş dosya 422", async () => {
    useMockLLM();
    const txt = new Blob([CV_TR.join("\n")], { type: "text/plain" });
    expect((await upload(txt, "cv.txt", "sahne-cv~kadin", false)).status).toBe(411);
    expect((await upload(null, "cv.txt")).status).toBe(400);
    expect((await upload(txt, "cv.txt", "sahne-star~kadin")).status).toBe(404);
    expect((await upload(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], { type: "image/jpeg" }), "cv.jpg")).status).toBe(422);
    expect((await upload(new Blob(["kısa"], { type: "text/plain" }), "cv.txt")).status).toBe(422);
    expect(seen).toHaveLength(0); // hiçbiri ücretli modele gitmedi
  });

  it("rıza yoksa 403", async () => {
    const f = new FormData();
    f.append("file", new Blob(["x"]), "cv.txt");
    const res = await POST(new Request("http://test/api/cv", { method: "POST", body: f }));
    expect(res.status).toBe(403);
  });
});

describe("CV planı mülakatçı prompt'unda", () => {
  it("CV özeti ve CV'den çıkan sorular konu listesine girer; açılış sorusu tekrar sorulmaz", () => {
    const s = getScenario("sahne-cv~erkek")!;
    const plan = {
      headline: "Bilgisayar mühendisliği son sınıf, fintech stajı",
      highlights: ["Papara'da test otomasyonu", "Kulüp etkinlik uygulaması"],
      questions: ["Papara stajınızdan bahseder misiniz?", "Test otomasyonunda hangi araçları kullandınız?", "Etkinlik uygulamasında sizin rolünüz neydi?"],
      opening: "Merhaba, hoş geldiniz. Ben Burak Şahin. CV'nizi inceledim; Papara stajınızdan bahseder misiniz?",
    };
    const p = buildCharacterSystemPrompt(s, null, plan);
    expect(p).toContain("Burak Şahin, İnsan Kaynakları Uzmanı");
    expect(p).toContain("Papara'da test otomasyonu");
    expect(p).toContain("1. Test otomasyonunda hangi araçları kullandınız?");
    expect(p).not.toContain("1. Papara stajınızdan bahseder misiniz?");
    expect(p).toContain(plan.opening);
  });
});
