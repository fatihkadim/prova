import type { Emotion } from "@/lib/types";

export type TTSName = "freya" | "elevenlabs" | "openai" | "mock";

export interface TTSRequest { text: string; emotion: Emotion; intensity: number; voiceId?: string }

export interface TTSProvider {
  name: TTSName;
  /** Dönen içerik türü (mp3 → audio/mpeg). */
  contentType: string;
  /** Anahtar vb. yapılandırma mevcut mu? Yoksa yedek zincirinde atlanır. */
  isConfigured(): boolean;
  synthesize(req: TTSRequest, signal?: AbortSignal): Promise<ReadableStream<Uint8Array>>;
}

export class TTSProviderError extends Error {
  constructor(public readonly provider: TTSName, public readonly status: number | null, message: string) {
    super(`[${provider}] ${message}`);
    this.name = "TTSProviderError";
  }
}

export function bytesToStream(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}
