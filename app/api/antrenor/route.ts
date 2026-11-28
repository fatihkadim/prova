// Kişisel antrenör: bu cihazın karnelerinden istatistik ve plan.
// GET  → istatistik + kurala dayalı plan (dil modeli çağrılmaz, ücretsiz).
// POST → istatistik + ajan planı (yalnızca toplu istatistik dil modeline gider; geçerli açık rıza şart).
import { NextResponse } from "next/server";
import { loadOwnerSessions } from "@/lib/storage";
import { allScenarios } from "@/lib/scenarios";
import { viewerFromCookieHeader } from "@/lib/privacy/consent";
import { paidGate } from "@/lib/guard";
import { cachedTrainerPlan, computeStats, deterministicPlan } from "@/lib/agents/trainer";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  const stats = computeStats(await loadOwnerSessions(viewer.owner));
  return NextResponse.json({ stats, plan: deterministicPlan(stats, allScenarios()) }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  // Rıza + cihaz başı ve toplam kullanım sınırı (rıza herkesin alabileceği bir şey olduğu için toplam sınır asıl tavandır).
  const gate = paidGate(req, "antrenor");
  if ("response" in gate) return gate.response;
  const owner = gate.viewer.owner!;
  const stats = computeStats(await loadOwnerSessions(owner));
  const plan = await cachedTrainerPlan(owner, stats, allScenarios());
  return NextResponse.json({ stats, plan }, { headers: { "cache-control": "no-store" } });
}
