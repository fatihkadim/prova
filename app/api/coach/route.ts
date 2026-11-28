// POST /api/coach → canlı koçun bu tur için ipucu (yoksa null). İstemci yalnızca koç açıkken, arka planda çağırır.
import { NextResponse } from "next/server";
import { z } from "zod";
import type { DialogueLine } from "@/lib/types";
import { getScenario } from "@/lib/scenarios";
import { EmotionSchema } from "@/lib/schemas";
import { jsonBody, paidGate } from "@/lib/guard";
import { maskLines } from "@/lib/privacy/mask";
import { runCoachTurn } from "@/lib/agents/coach";

const BodySchema = z.object({
  scenarioId: z.string().max(100),
  history: z.array(z.object({ speaker: z.enum(["user", "character"]), text: z.string().max(4000), t: z.number(), emotion: EmotionSchema.optional() })).max(400),
  // Son verilen ipuçları: koç aynı şeyi tekrarlamasın.
  previous: z.array(z.string().max(200)).max(5).optional(),
});

export async function POST(req: Request) {
  const gate = paidGate(req, "coach");
  if ("response" in gate) return gate.response;
  const read = await jsonBody(req, 2_000_000);
  if ("response" in read) return read.response;
  const parsed = BodySchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const scenario = getScenario(parsed.data.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
  // Kişisel veriler dil modeline gitmeden maskelenir; koça yalnızca son satırlar gider.
  const turn = await runCoachTurn(scenario, maskLines(parsed.data.history.slice(-16)) as DialogueLine[], parsed.data.previous ?? []);
  return NextResponse.json(turn);
}
