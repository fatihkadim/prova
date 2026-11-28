import { NextResponse } from "next/server";
import { z } from "zod";
import { getScenario } from "@/lib/scenarios";
import { EmotionSchema } from "@/lib/schemas";
import { AllTTSFailedError, providerOrder, resolveVoice, synthesizeWithFallback } from "@/lib/tts";

const BodySchema = z.object({
  text: z.string().min(1).max(600),
  emotion: EmotionSchema,
  intensity: z.number().min(0).max(1).default(0.5),
  scenarioId: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const { text, emotion, intensity, scenarioId } = parsed.data;
  const { preferred, voiceByProvider } = resolveVoice(scenarioId ? getScenario(scenarioId) : undefined);

  try {
    const res = await synthesizeWithFallback({ text, emotion, intensity }, { order: providerOrder(preferred), voiceByProvider });
    return new Response(res.stream, {
      headers: {
        "content-type": res.contentType,
        "cache-control": "no-store",
        "x-prova-tts-provider": res.provider,
      },
    });
  } catch (e) {
    if (e instanceof AllTTSFailedError) {
      return NextResponse.json(
        { error: "Karakterin sesi şu an üretilemiyor; metin ekranda gösterilecek.", tried: e.tried.map((t) => t.provider) },
        { status: 503 },
      );
    }
    throw e;
  }
}
