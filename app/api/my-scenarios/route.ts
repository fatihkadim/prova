// Kullanıcının kendi senaryoları: GET liste · POST tariften üret ve kaydet · DELETE ?id= (yumuşak silme).
// Senaryolar yalnızca oluşturan cihaza görünür (custom.owner = cihaz özeti); başkası listeleyemez, açamaz, silemez.
import { NextResponse } from "next/server";
import { viewerFromCookieHeader } from "@/lib/privacy/consent";
import { maskPII } from "@/lib/privacy/mask";
import { jsonBody, limitUsage, paidGate } from "@/lib/guard";
import { GenerateInputSchema, generateInterviewScenario, generateScenario, InterviewInputSchema } from "@/lib/agents/scenario";
import { userType } from "@/lib/scenarios/contexts";
import { archiveCustomScenario, CustomScenarioError, MAX_PERSONAL_SCENARIOS, personalScenarios, saveCustomScenario } from "@/lib/scenarios/custom";

export const runtime = "nodejs";

const noOwner = () => NextResponse.json({ error: "Önce aydınlatma metnini onaylayın." }, { status: 403 });

export async function GET(req: Request) {
  const { owner } = viewerFromCookieHeader(req.headers.get("cookie"));
  if (!owner) return noOwner();
  return NextResponse.json({ scenarios: personalScenarios(owner) }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  // Ücretli dil modeli: açık rıza + kullanım sınırı.
  const gate = paidGate(req, "scenario-generate");
  if ("response" in gate) return gate.response;
  const owner = gate.viewer.owner!;
  const read = await jsonBody(req, 20_000);
  if ("response" in read) return read.response;
  // Tür (lib/scenarios/contexts.ts USER_TYPES) modu ve bağlamı belirler; istemci modu doğrudan seçemez.
  const body = (read.body ?? {}) as Record<string, unknown>;
  const type = userType(typeof body.type === "string" ? body.type : "satis");
  if (!type) return NextResponse.json({ error: "Geçersiz senaryo türü" }, { status: 400 });
  if (personalScenarios(owner).length >= MAX_PERSONAL_SCENARIOS) {
    return NextResponse.json({ error: `En fazla ${MAX_PERSONAL_SCENARIOS} kendi senaryonuz olabilir; önce birini silin.` }, { status: 409 });
  }
  let r;
  if (type.mode === "sahne") {
    const parsed = InterviewInputSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Geçersiz istek" }, { status: 400 });
    // Tarifte yanlışlıkla kişisel veri varsa dil modeline gitmeden maskelenir.
    r = await generateInterviewScenario({ ...parsed.data, description: maskPII(parsed.data.description) }, owner);
  } else {
    const parsed = GenerateInputSchema.safeParse({ ...body, mode: type.mode, context: type.id });
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Geçersiz istek" }, { status: 400 });
    r = await generateScenario({ ...parsed.data, description: maskPII(parsed.data.description) }, "Kendi senaryom", undefined, owner);
  }
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 });
  try {
    return NextResponse.json({ scenario: saveCustomScenario(r.scenario) }, { status: 201 });
  } catch (e) {
    if (e instanceof CustomScenarioError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(req: Request) {
  const { owner } = viewerFromCookieHeader(req.headers.get("cookie"));
  if (!owner) return noOwner();
  const limited = limitUsage("scenario-write", owner);
  if (limited) return limited;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  return archiveCustomScenario(id, owner) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
}
