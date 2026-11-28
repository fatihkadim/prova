// GET /api/sessions/<id>/transcript?format=pdf|docx|txt → transkripti indirilebilir dosya olarak döner.
import { loadSessionRecord, logAccess } from "@/lib/storage";
import { actorLabel, canView, viewerFromCookieHeader } from "@/lib/privacy/consent";
import { characterName, getScenario } from "@/lib/scenarios";
import { contentDisposition, transcriptDoc, transcriptDocx, transcriptFileName, transcriptPdf, transcriptTxt, type TranscriptFormat } from "@/lib/export/transcript";

export const runtime = "nodejs";

const TYPES: Record<TranscriptFormat, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain; charset=utf-8",
};

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const format = new URL(req.url).searchParams.get("format");
  if (format !== "pdf" && format !== "docx" && format !== "txt") {
    return Response.json({ error: "format pdf, docx ya da txt olmalı" }, { status: 400 });
  }
  const rec = await loadSessionRecord(id);
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (!rec || !canView(viewer, id, rec.owner)) return Response.json({ error: "Oturum bulunamadı" }, { status: 404 });
  const session = rec.session;
  logAccess(id, actorLabel(viewer, rec.owner), "indirme");

  const scenario = getScenario(session.scenarioId);
  const title = scenario?.title ?? session.scenarioId;
  const doc = transcriptDoc(session, title, scenario ? characterName(scenario) : "Karakter");
  // txt başına BOM: eski Not Defteri Türkçe karakterleri doğru okusun.
  const body =
    format === "pdf" ? await transcriptPdf(doc)
    : format === "docx" ? await transcriptDocx(doc)
    : new TextEncoder().encode(`﻿${transcriptTxt(doc)}`);
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": TYPES[format],
      "Content-Disposition": contentDisposition(transcriptFileName(title, session.createdAt, format)),
      "Cache-Control": "no-store",
    },
  });
}
