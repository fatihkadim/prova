// GET /api/sessions/<id>/transcript?format=pdf|docx → transkripti indirilebilir dosya olarak döner.
import { loadSessionOrDemo } from "@/lib/demo";
import { characterName, getScenario } from "@/lib/scenarios";
import { contentDisposition, transcriptDoc, transcriptDocx, transcriptFileName, transcriptPdf, type TranscriptFormat } from "@/lib/export/transcript";

export const runtime = "nodejs";

const TYPES: Record<TranscriptFormat, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const format = new URL(req.url).searchParams.get("format");
  if (format !== "pdf" && format !== "docx") {
    return Response.json({ error: "format pdf ya da docx olmalı" }, { status: 400 });
  }
  const session = await loadSessionOrDemo(id);
  if (!session) return Response.json({ error: "Oturum bulunamadı" }, { status: 404 });

  const scenario = getScenario(session.scenarioId);
  const title = scenario?.title ?? session.scenarioId;
  const doc = transcriptDoc(session, title, scenario ? characterName(scenario) : "Karakter");
  const body = format === "pdf" ? await transcriptPdf(doc) : await transcriptDocx(doc);
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": TYPES[format],
      "Content-Disposition": contentDisposition(transcriptFileName(title, session.createdAt, format)),
      "Cache-Control": "no-store",
    },
  });
}
