import { NextResponse } from "next/server";
import { z } from "zod";
import { getScenario } from "@/lib/scenarios";
import { EmotionSchema } from "@/lib/schemas";
import { jsonBody, paidGate } from "@/lib/guard";
import { AllTTSFailedError, providerOrder, resolveVoice, synthesizeWithFallback } from "@/lib/tts";

const BodySchema = z.object({
  text: z.string().min(1).max(600),
  emotion: EmotionSchema,
  intensity: z.number().min(0).max(1).default(0.5),
  scenarioId: z.string().max(100).optional(),
});

export async function POST(req: Request) {
  // Ücretli ses sentezi: rıza + kullanım sınırı + küçük gövde.
  const gate = paidGate(req, "tts");
  if ("response" in gate) return gate.response;
  const read = await jsonBody(req, 16_000);
  if ("response" in read) return read.response;
  const parsed = BodySchema.safeParse(read.body);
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
