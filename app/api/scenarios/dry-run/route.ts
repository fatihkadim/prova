// POST /api/scenarios/dry-run → taslak senaryoyla simüle öğrenci arasında 3 turluk deneme konuşması.
import { NextResponse } from "next/server";
import type { Scenario } from "@/lib/types";
import { viewerFromCookieHeader } from "@/lib/privacy/consent";
import { CustomScenarioSchema } from "@/lib/scenarios/schema";
import { rateLimit } from "@/lib/rate-limit";
import { dryRunScenario } from "@/lib/agents/scenario";
import { jsonBody } from "@/lib/guard";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (viewer.role !== "egitmen") return NextResponse.json({ error: "Yalnızca eğitmen deneme konuşması yapabilir." }, { status: 403 });
  const read = await jsonBody(req, 200_000);
  if ("response" in read) return read.response;
  const body = read.body as { scenario?: unknown } | null;
  const parsed = CustomScenarioSchema.safeParse(body?.scenario);
  if (!parsed.success) return NextResponse.json({ error: "Senaryo geçersiz.", issues: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  const limit = rateLimit("senaryo-deneme", 30, 60 * 60_000);
  if (!limit.ok) return NextResponse.json({ error: "Çok fazla deneme konuşması yapıldı, biraz sonra tekrar deneyin." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSec) } });
  return NextResponse.json(await dryRunScenario(parsed.data as Scenario));
}
