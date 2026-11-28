// Eğitmen senaryoları: GET liste · POST kaydet/güncelle · DELETE ?id= (yumuşak silme). Yalnızca eğitmen.
import { NextResponse } from "next/server";
import { viewerFromCookieHeader } from "@/lib/privacy/consent";
import { jsonBody, limitUsage } from "@/lib/guard";
import { archiveCustomScenario, CustomScenarioError, loadCustomScenarios, saveCustomScenario } from "@/lib/scenarios/custom";

export const runtime = "nodejs";

const FORBIDDEN = () => NextResponse.json({ error: "Yalnızca eğitmen." }, { status: 403 });
const isInstructor = (req: Request) => viewerFromCookieHeader(req.headers.get("cookie")).role === "egitmen";

export async function GET(req: Request) {
  if (!isInstructor(req)) return FORBIDDEN();
  return NextResponse.json({ scenarios: loadCustomScenarios() }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (viewer.role !== "egitmen") return FORBIDDEN();
  const limited = limitUsage("scenario-write", `egitmen:${viewer.name}`);
  if (limited) return limited;
  const read = await jsonBody(req, 200_000);
  if ("response" in read) return read.response;
  const body = read.body as { scenario?: Record<string, unknown> } | null;
  if (!body?.scenario || typeof body.scenario !== "object") return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const prev = loadCustomScenarios().find((s) => s.id === body.scenario!.id);
  // Kim ve ne zaman: istemciden gelene güvenilmez.
  const scenario = { ...body.scenario, custom: { createdBy: prev?.custom?.createdBy ?? (viewer.name || "Eğitmen"), createdAt: prev?.custom?.createdAt ?? new Date().toISOString() } };
  try {
    return NextResponse.json({ scenario: saveCustomScenario(scenario) }, { status: prev ? 200 : 201 });
  } catch (e) {
    if (e instanceof CustomScenarioError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (viewer.role !== "egitmen") return FORBIDDEN();
  const limited = limitUsage("scenario-write", `egitmen:${viewer.name}`);
  if (limited) return limited;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  return archiveCustomScenario(id) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
}
