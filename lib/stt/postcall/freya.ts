// freya-stt — kelime zaman damgası VERMEZ. Yalnızca dolgu sayımı / doğruluk karşılaştırması için.
import { serverConfig } from "@/lib/config";
import { FREYA_MAX_BYTES, mapSttStatus, STTProviderError, type PostCallSTTProvider } from "./provider";

interface FreyaVerbose { text: string; language?: string; words?: { word: string; confidence: number }[] }

export const freyaSTT: PostCallSTTProvider = {
  name: "freya",
  supportsWordTimestamps: false,
  async transcribe(file) {
    if (file.size > FREYA_MAX_BYTES) throw new STTProviderError("freya", "too_large", 400, "Dosya 15 MB sınırını aşıyor");
    const form = new FormData();
    form.append("file", file, "kayit.webm");
    form.append("model", serverConfig.freyaSttModel());
    form.append("response_format", "verbose_json");
    const res = await fetch(`${serverConfig.freyaSttBaseUrl()}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${serverConfig.freyaApiKey()}` },
      body: form,
    }).catch((e: unknown) => {
      throw new STTProviderError("freya", "unknown", null, e instanceof Error ? e.message : String(e));
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { error?: { message?: string } | string };
        msg = typeof body.error === "string" ? body.error : (body.error?.message ?? msg);
      } catch { /* gövde JSON değil */ }
      throw new STTProviderError("freya", mapSttStatus(res.status, msg), res.status, msg);
    }
    const body = (await res.json()) as FreyaVerbose;
    return { text: body.text ?? "", words: [], segments: [] };
  },
};
