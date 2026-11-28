// OpenAI TTS — ikinci yedek. Duygu `instructions` alanıyla verilir.
import OpenAI from "openai";
import { serverConfig } from "@/lib/config";
import { buildOpenAIInstructions, stripAllTags } from "./freya-tags";
import { TTSProviderError, type TTSProvider } from "./provider";

export const openaiTTS: TTSProvider = {
  name: "openai",
  contentType: "audio/mpeg",
  isConfigured: () => serverConfig.openaiApiKey() !== "",
  async synthesize(req, signal) {
    const client = new OpenAI({ apiKey: serverConfig.openaiApiKey(), maxRetries: 0 });
    try {
      const res = await client.audio.speech.create(
        {
          model: serverConfig.openaiTtsModel(),
          voice: (req.voiceId ?? serverConfig.openaiTtsVoice()) as "coral",
          input: stripAllTags(req.text),
          instructions: buildOpenAIInstructions(req.emotion),
          response_format: "mp3",
        },
        { signal },
      );
      if (!res.body) throw new TTSProviderError("openai", res.status, "Boş gövde");
      return res.body as ReadableStream<Uint8Array>;
    } catch (e) {
      if (e instanceof TTSProviderError) throw e;
      const status = e instanceof OpenAI.APIError ? (e.status ?? null) : null;
      throw new TTSProviderError("openai", status, e instanceof Error ? e.message : String(e));
    }
  },
};
