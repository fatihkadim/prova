// POST /api/scenarios/generate → eğitmenin tarifinden senaryo taslağı (kaydedilmez; eğitmen inceleyip kaydeder).
import { NextResponse } from "next/server";
import { viewerFromCookieHeader } from "@/lib/privacy/consent";
import { maskPII } from "@/lib/privacy/mask";
import { rateLimit } from "@/lib/rate-limit";
import { GenerateInputSchema, generateScenario } from "@/lib/agents/scenario";
import { jsonBody } from "@/lib/guard";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (viewer.role !== "egitmen") return NextResponse.json({ error: "Yalnızca eğitmen senaryo üretebilir." }, { status: 403 });
  const read = await jsonBody(req, 20_000);
  if ("response" in read) return read.response;
  const parsed = GenerateInputSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Geçersiz istek" }, { status: 400 });
  const limit = rateLimit("senaryo-uret", 20, 60 * 60_000);
  if (!limit.ok) return NextResponse.json({ error: "Çok fazla senaryo üretildi, biraz sonra tekrar deneyin." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSec) } });
  // Tarifte yanlışlıkla gerçek kişisel veri varsa dil modeline gitmeden maskelenir.
  const r = await generateScenario({ ...parsed.data, description: maskPII(parsed.data.description) }, viewer.name);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 });
  return NextResponse.json({ scenario: r.scenario });
}
