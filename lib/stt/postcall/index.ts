import { serverConfig } from "@/lib/config";
import type { PostCallResult, PostCallSTTProvider } from "./provider";
import { STTProviderError } from "./provider";
import { whisperSTT } from "./whisper";
import { freyaSTT } from "./freya";
import { mockPostCallSTT } from "./mock";

const REGISTRY: Record<PostCallSTTProvider["name"], PostCallSTTProvider> = {
  whisper: whisperSTT,
  freya: freyaSTT,
  mock: mockPostCallSTT,
};

export interface TranscribeOutcome extends PostCallResult { provider: string; notice?: string }

/**
 * Seçili sağlayıcıyla yazıya döker. Sağlayıcı kelime zaman damgası vermiyorsa ya da hata verirse
 * whisper'a düşer (metrikler kelime damgasına muhtaç).
 */
export async function transcribeWithFallback(
  file: Blob,
  registry: Record<PostCallSTTProvider["name"], PostCallSTTProvider> = REGISTRY,
): Promise<TranscribeOutcome> {
  const primary = registry[serverConfig.postcallSttProvider()];
  if (primary.name === "mock" || primary.name === "whisper") {
    return { ...(await primary.transcribe(file, "tr")), provider: primary.name };
  }
  let notice: string | undefined;
  try {
    const res = await primary.transcribe(file, "tr");
    if (primary.supportsWordTimestamps && res.words.length) return { ...res, provider: primary.name };
    notice = "Seçili ses tanıma servisi kelime zamanı vermiyor; whisper kullanıldı.";
  } catch (e) {
    notice = e instanceof STTProviderError ? e.userMessage : "Ses tanıma servisine ulaşılamadı; whisper kullanıldı.";
  }
  return { ...(await registry.whisper.transcribe(file, "tr")), provider: "whisper", notice };
}
