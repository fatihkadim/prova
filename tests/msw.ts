import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll } from "vitest";

/** İnternetsiz test: tanımsız her dış istek hata verir. */
export const server = setupServer();

export function setupMswServer() {
  beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
}

export const FREYA_TTS = "https://tts.freyavoice.ai/v1/audio/speech";
export const FREYA_STT = "https://stt.freyavoice.ai/v1/audio/transcriptions";
export const OPENAI = "https://api.openai.com/v1";
export const ELEVEN = "https://api.elevenlabs.io/v1/text-to-speech/:voice/stream";

export function setEnv(vars: Record<string, string>) {
  const old: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    old[k] = process.env[k];
    process.env[k] = v;
  }
  return () => {
    for (const [k, v] of Object.entries(old)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
}

export async function streamToBytes(s: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  return new Uint8Array(await new Response(s).arrayBuffer());
}
