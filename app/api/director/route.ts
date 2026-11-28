// POST /api/director → yönetmen ajanının bir sonraki karakter turu için kararı.
// İstemci bunu karakter konuşurken arka planda çağırır; sonucu bir sonraki /api/character isteğiyle geri gönderir.
import { NextResponse } from "next/server";
import { z } from "zod";
import type { DialogueLine } from "@/lib/types";
import { getScenario } from "@/lib/scenarios";
import { EmotionSchema } from "@/lib/schemas";
import { jsonBody, paidGate } from "@/lib/guard";
import { maskLines } from "@/lib/privacy/mask";
import { directorApplies, runDirector } from "@/lib/agents/director";

const BodySchema = z.object({
  scenarioId: z.string().max(100),
  history: z.array(z.object({ speaker: z.enum(["user", "character"]), text: z.string().max(4000), t: z.number(), emotion: EmotionSchema.optional() })).max(400),
  elapsedSec: z.number().min(0).max(4 * 3600),
});

export async function POST(req: Request) {
  const gate = paidGate(req, "director");
  if ("response" in gate) return gate.response;
  const read = await jsonBody(req, 2_000_000);
  if ("response" in read) return read.response;
  const parsed = BodySchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const scenario = getScenario(parsed.data.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
  if (!directorApplies(scenario)) return NextResponse.json({ direction: null });
  // Kişisel veriler dil modeline gitmeden maskelenir.
  const direction = await runDirector(scenario, maskLines(parsed.data.history) as DialogueLine[], Math.round(parsed.data.elapsedSec));
  return NextResponse.json({ direction });
}
