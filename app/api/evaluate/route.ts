import { NextResponse } from "next/server";
import { z } from "zod";
import type { DialogueLine, Metrics } from "@/lib/types";
import { getScenario } from "@/lib/scenarios";
import { EvaluationError, runEvaluation } from "@/lib/evaluate";
import { EmotionSchema } from "@/lib/schemas";
import { maskLines } from "@/lib/privacy/mask";

const BodySchema = z.object({
  scenarioId: z.string(),
  dialogue: z.array(z.object({ speaker: z.enum(["user", "character"]), text: z.string(), t: z.number(), emotion: EmotionSchema.optional() })),
  metrics: z.record(z.string(), z.unknown()),
});

export async function POST(req: Request) {
  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const scenario = getScenario(parsed.data.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
  try {
    // Kişisel veriler (TC, telefon…) dil modeline gitmeden maskelenir; kayıt da aynı maskeli metinle yapılır.
    const evaluation = await runEvaluation(scenario, maskLines(parsed.data.dialogue) as DialogueLine[], parsed.data.metrics as unknown as Metrics);
    return NextResponse.json(evaluation);
  } catch (e) {
    const msg = e instanceof EvaluationError ? "Karne üretilemedi, lütfen tekrar deneyin." : "Beklenmeyen hata";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
