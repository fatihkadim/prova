// POST /api/instructor-assist { id } → eğitmen asistanının not taslağı, dikkat bayrakları ve adım önerileri.
// Yalnızca eğitmen. Hiçbir şey kaydedilmez; erişim kaydına "asistan" olarak yazılır (KVKK: hesap verebilirlik).
import { NextResponse } from "next/server";
import { z } from "zod";
import { loadSessionRecord, logAccess } from "@/lib/storage";
import { getScenario } from "@/lib/scenarios";
import { actorLabel, viewerFromCookieHeader } from "@/lib/privacy/consent";
import { rateLimit } from "@/lib/rate-limit";
import { runAssistant } from "@/lib/agents/assistant";
import { jsonBody } from "@/lib/guard";

export const runtime = "nodejs";

const BodySchema = z.object({ id: z.string().max(80) });

export async function POST(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (viewer.role !== "egitmen") return NextResponse.json({ error: "Yalnızca eğitmen." }, { status: 403 });
  const read = await jsonBody(req, 2_000);
  if ("response" in read) return read.response;
  const parsed = BodySchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const rec = await loadSessionRecord(parsed.data.id);
  if (!rec) return NextResponse.json({ error: "Oturum bulunamadı" }, { status: 404 });
  const scenario = getScenario(rec.session.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
  const limit = rateLimit("egitmen-asistan", 60, 60 * 60_000);
  if (!limit.ok) return NextResponse.json({ error: "Çok fazla istek, biraz sonra tekrar deneyin." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSec) } });
  logAccess(rec.session.id, actorLabel(viewer, null), "asistan");
  // Karnedeki metin kayıt sırasında zaten maskelendi (lib/privacy/mask.ts).
  return NextResponse.json(await runAssistant(scenario, rec.session));
}
