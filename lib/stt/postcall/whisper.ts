// whisper-1, verbose_json + kelime/segment zaman damgası. Metrikler bu kelimelere dayanır.
import OpenAI from "openai";
import { serverConfig } from "@/lib/config";
import { FILLER_PRESERVING_PROMPT, mapSttStatus, STTProviderError, type PostCallSTTProvider } from "./provider";

interface VerboseJson {
  text: string;
  words?: { word: string; start: number; end: number }[];
  segments?: unknown[];
}

export function parseWhisperVerbose(body: VerboseJson) {
  return {
    text: body.text ?? "",
    words: (body.words ?? []).map((w) => ({ word: w.word, start: w.start, end: w.end })),
    segments: body.segments ?? [],
  };
}

export const whisperSTT: PostCallSTTProvider = {
  name: "whisper",
  supportsWordTimestamps: true,
  async transcribe(file, lang) {
    const client = new OpenAI({ apiKey: serverConfig.openaiApiKey(), maxRetries: 1 });
    try {
      const f = file instanceof File ? file : new File([file], "kayit.webm", { type: file.type || "audio/webm" });
      const res = await client.audio.transcriptions.create({
        file: f,
        model: serverConfig.postcallSttModel(),
        language: lang,
        prompt: FILLER_PRESERVING_PROMPT,
        response_format: "verbose_json",
        timestamp_granularities: ["word", "segment"],
      });
      return parseWhisperVerbose(res as unknown as VerboseJson);
    } catch (e) {
      const status = e instanceof OpenAI.APIError ? (e.status ?? null) : null;
      const msg = e instanceof Error ? e.message : String(e);
      throw new STTProviderError("whisper", mapSttStatus(status, msg), status, msg);
    }
  },
};
