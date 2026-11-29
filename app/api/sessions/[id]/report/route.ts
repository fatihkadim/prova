// GET /api/sessions/<id>/report?self=1..5 → karneyi PDF olarak döner.
// self: kullanıcının öz değerlendirmesi; tarayıcıda tutulduğu için düğme gönderir (yoksa PDF'te yer almaz).
import { loadSessionRecord, logAccess } from "@/lib/storage";
import { actorLabel, canView, viewerFromCookieHeader } from "@/lib/privacy/consent";
import { getScenario } from "@/lib/scenarios";
import { contentDisposition, transcriptFileName } from "@/lib/export/transcript";
import { reportPdf } from "@/lib/export/report";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = await loadSessionRecord(id);
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (!rec || !canView(viewer, id, rec.owner)) return Response.json({ error: "Oturum bulunamadı" }, { status: 404 });
  const session = rec.session;
  logAccess(id, actorLabel(viewer, rec.owner), "indirme");

  const selfRaw = Number(new URL(req.url).searchParams.get("self"));
  const self = Number.isInteger(selfRaw) && selfRaw >= 1 && selfRaw <= 5 ? selfRaw : null;
  const scenario = getScenario(session.scenarioId);
  const title = scenario?.title ?? session.scenarioId;
  const evaluation = { ...session.evaluation, ...(session.instructor?.edits ?? {}) };
  const body = await reportPdf({ session, scenario, evaluation, self });
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": contentDisposition(transcriptFileName(`Karne - ${title}`, session.createdAt, "pdf")),
      "Cache-Control": "no-store",
    },
  });
}
