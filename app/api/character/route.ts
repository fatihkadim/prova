import { NextResponse } from "next/server";
import { z } from "zod";
import { getScenario } from "@/lib/scenarios";
import { runCharacterTurn } from "@/lib/character";
import { EmotionSchema } from "@/lib/schemas";
import { maskLines, maskPII } from "@/lib/privacy/mask";
import { DirectionSchema, directorApplies } from "@/lib/agents/director";
import { jsonBody, paidGate } from "@/lib/guard";
import { CvPlanSchema } from "@/lib/cv/plan";

const MAX_BODY = 2_000_000;

const BodySchema = z.object({
  scenarioId: z.string().max(100),
  history: z.array(z.object({ speaker: z.enum(["user", "character"]), text: z.string().max(4000), t: z.number(), emotion: EmotionSchema.optional(), mood: z.number().optional(), interrupted: z.boolean().optional() })).max(400),
  userText: z.string().min(1).max(4000),
  prevMood: z.number().nullable().optional(),
  // Yönetmen ajanının son kararı (istemci geri gönderir). Ayrı doğrulanır: bozuksa tur yönetmensiz sürer, istek reddedilmez.
  direction: z.unknown().optional(),
  elapsedSec: z.number().min(0).max(4 * 3600).optional(),
  // CV'ye dayalı mülakat: adayın CV planı (istemcide tutulur, her turda gönderilir). Bozuksa CV'siz sürer.
  cv: z.unknown().optional(),
});

export async function POST(req: Request) {
  // Ücretli dil modeli: geçerli açık rıza + kullanım sınırı + gövde boyutu.
  const gate = paidGate(req, "character");
  if ("response" in gate) return gate.response;
  const read = await jsonBody(req, MAX_BODY);
  if ("response" in read) return read.response;
  const parsed = BodySchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const scenario = getScenario(parsed.data.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });

  // Kişisel veriler (TC, telefon…) dil modeline gitmeden maskelenir.
  const { history, userText } = parsed.data;
  const dir = directorApplies(scenario) ? DirectionSchema.safeParse(parsed.data.direction) : null;
  const cv = scenario.needsCv && parsed.data.cv ? CvPlanSchema.safeParse(parsed.data.cv) : null;
  const result = await runCharacterTurn({
    scenario, prevMood: parsed.data.prevMood, elapsedSec: parsed.data.elapsedSec,
    history: maskLines(history), userText: maskPII(userText),
    direction: dir?.success ? dir.data : null,
    cv: cv?.success ? cv.data : null,
  });
  return NextResponse.json(result.turn, {
    headers: { "x-prova-attempts": String(result.attempts), "x-prova-fallback": result.fallback ? (result.reason ?? "1") : "0" },
  });
}
