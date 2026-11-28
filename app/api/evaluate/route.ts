import { NextResponse } from "next/server";
import { z } from "zod";
import type { DialogueLine, Metrics } from "@/lib/types";
import { getScenario } from "@/lib/scenarios";
import { EvaluationError, runEvaluation } from "@/lib/evaluate";
import { EmotionSchema } from "@/lib/schemas";
import { maskLines } from "@/lib/privacy/mask";
import { jsonBody, jsonSizeAtMost, paidGate } from "@/lib/guard";
import { SEAL_HEADER, sealEvaluation } from "@/lib/privacy/seal";

const MAX_BODY = 4_000_000;

const BodySchema = z.object({
  scenarioId: z.string().max(100),
  dialogue: z.array(z.object({ speaker: z.enum(["user", "character"]), text: z.string().max(4000), t: z.number(), emotion: EmotionSchema.optional() })).max(800),
  metrics: z.record(z.string(), z.unknown()).refine(jsonSizeAtMost(200_000), "metrik çok büyük"),
});

export async function POST(req: Request) {
  // Ücretli: tek istek birden çok dil modeli çağrısına dönüşür; rıza + sıkı kullanım sınırı.
  const gate = paidGate(req, "evaluate");
  if ("response" in gate) return gate.response;
  const read = await jsonBody(req, MAX_BODY);
  if ("response" in read) return read.response;
  const parsed = BodySchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const scenario = getScenario(parsed.data.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
  try {
    // Kişisel veriler (TC, telefon…) dil modeline gitmeden maskelenir; kayıt da aynı maskeli metinle yapılır.
    const dialogue = maskLines(parsed.data.dialogue) as DialogueLine[];
    const evaluation = await runEvaluation(scenario, dialogue, parsed.data.metrics as unknown as Metrics);
    // Mühür: kayıt sırasında karnenin bu konuşmanın sunucu değerlendirmesi olduğu doğrulanır.
    return NextResponse.json(evaluation, { headers: { [SEAL_HEADER]: sealEvaluation(scenario.id, dialogue, evaluation) } });
  } catch (e) {
    const msg = e instanceof EvaluationError ? "Karne üretilemedi, lütfen tekrar deneyin." : "Beklenmeyen hata";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
