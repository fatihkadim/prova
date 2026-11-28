import { NextResponse } from "next/server";
import { z } from "zod";
import { getScenario } from "@/lib/scenarios";
import { runCharacterTurn } from "@/lib/character";
import { EmotionSchema } from "@/lib/schemas";
import { maskLines, maskPII } from "@/lib/privacy/mask";

const BodySchema = z.object({
  scenarioId: z.string(),
  history: z.array(z.object({ speaker: z.enum(["user", "character"]), text: z.string(), t: z.number(), emotion: EmotionSchema.optional(), mood: z.number().optional(), interrupted: z.boolean().optional() })),
  userText: z.string().min(1),
  prevMood: z.number().nullable().optional(),
});

export async function POST(req: Request) {
  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const scenario = getScenario(parsed.data.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });

  // Kişisel veriler (TC, telefon…) dil modeline gitmeden maskelenir.
  const { history, userText } = parsed.data;
  const result = await runCharacterTurn({ ...parsed.data, history: maskLines(history), userText: maskPII(userText), scenario });
  return NextResponse.json(result.turn, {
    headers: { "x-prova-attempts": String(result.attempts), "x-prova-fallback": result.fallback ? (result.reason ?? "1") : "0" },
  });
}
