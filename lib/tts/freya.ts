// Freya TTS — OpenAI uyumlu REST: POST {FREYA_TTS_BASE_URL}/audio/speech
import OpenAI from "openai";
import { serverConfig } from "@/lib/config";
import { applyFreyaTags } from "./freya-tags";
import { TTSProviderError, type TTSProvider } from "./provider";

export const freyaTTS: TTSProvider = {
  name: "freya",
  contentType: "audio/mpeg",
  isConfigured: () => serverConfig.freyaApiKey() !== "",
  async synthesize(req, signal) {
    const client = new OpenAI({ baseURL: serverConfig.freyaTtsBaseUrl(), apiKey: serverConfig.freyaApiKey(), maxRetries: 0 });
    try {
      const res = await client.audio.speech.create(
        {
          model: serverConfig.freyaTtsModel(),
          voice: (req.voiceId ?? serverConfig.freyaVoice()) as "alloy",
          input: applyFreyaTags(req.text, req.emotion),
          response_format: "mp3",
        },
        { signal },
      );
      if (!res.body) throw new TTSProviderError("freya", res.status, "Boş gövde");
      return res.body as ReadableStream<Uint8Array>;
    } catch (e) {
      if (e instanceof TTSProviderError) throw e;
      const status = e instanceof OpenAI.APIError ? (e.status ?? null) : null;
      throw new TTSProviderError("freya", status, e instanceof Error ? e.message : String(e));
    }
  },
};
