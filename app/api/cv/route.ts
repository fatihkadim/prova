// CV'den mülakat planı: dosya okunur, kişisel veriler maskelenir, mülakatçı ajanı soru planını çıkarır.
// Dosya da metin de saklanmaz; yalnızca plan istemciye döner (oturum boyunca sekmede tutulur).
import { NextResponse } from "next/server";
import { getScenario } from "@/lib/scenarios";
import { paidGate } from "@/lib/guard";
import { CV_FILE_MAX } from "@/lib/cv/plan";
import { CvReadError, extractCvText } from "@/lib/cv/extract";
import { planFromCv } from "@/lib/cv/agent";

export const runtime = "nodejs";

const tooLarge = () => NextResponse.json({ error: "Dosya çok büyük (en fazla 5 MB)." }, { status: 413 });

export async function POST(req: Request) {
  const gate = paidGate(req, "cv");
  if ("response" in gate) return gate.response;
  const declared = Number(req.headers.get("content-length") ?? "");
  if (!req.headers.get("content-length") || !Number.isFinite(declared)) {
    return NextResponse.json({ error: "Dosyanın boyutu bildirilmeli" }, { status: 411 });
  }
  if (declared > CV_FILE_MAX + 64 * 1024) return tooLarge();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const scenarioId = form?.get("scenarioId");
  if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "CV dosyası eksik" }, { status: 400 });
  if (file.size > CV_FILE_MAX) return tooLarge();
  const scenario = typeof scenarioId === "string" ? getScenario(scenarioId) : undefined;
  if (!scenario?.needsCv) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });

  let text: string;
  try {
    text = await extractCvText(file, file instanceof File ? file.name : "cv");
  } catch (e) {
    const msg = e instanceof CvReadError ? e.message : "Dosya okunamadı.";
    return NextResponse.json({ error: msg }, { status: 422 });
  }
  const plan = await planFromCv(scenario, text);
  if (!plan) return NextResponse.json({ error: "CV şu an değerlendirilemedi. Biraz sonra tekrar deneyin." }, { status: 503 });
  return NextResponse.json(plan, { headers: { "cache-control": "no-store" } });
}
