// TTS sağlayıcı seçimi + yedek zinciri: freya → elevenlabs → openai (proje.md 8, 13).
import type { Scenario } from "@/lib/types";
import { serverConfig, TIMEOUTS } from "@/lib/config";
import { freyaTTS } from "./freya";
import { elevenlabsTTS } from "./elevenlabs";
import { openaiTTS } from "./openai";
import { mockTTS } from "./mock";
import { TTSProviderError, type TTSName, type TTSProvider, type TTSRequest } from "./provider";

const REGISTRY: Record<TTSName, TTSProvider> = { freya: freyaTTS, elevenlabs: elevenlabsTTS, openai: openaiTTS, mock: mockTTS };
const CHAIN: TTSName[] = ["freya", "elevenlabs", "openai"];

/** Tercih edilen sağlayıcı başta olacak şekilde zincir. mock seçiliyse yalnızca mock. */
export function providerOrder(preferred: TTSName): TTSName[] {
  if (preferred === "mock") return ["mock"];
  return [preferred, ...CHAIN.filter((n) => n !== preferred)];
}

/** Senaryodaki character.voice önceliklidir; yoksa TTS_PROVIDER + FREYA_VOICE. */
export function resolveVoice(scenario: Scenario | undefined): { preferred: TTSName; voiceByProvider: Partial<Record<TTSName, string>> } {
  const envPreferred = serverConfig.ttsProvider();
  if (envPreferred === "mock") return { preferred: "mock", voiceByProvider: {} };
  const v = scenario?.character?.voice;
  return {
    preferred: v?.provider ?? envPreferred,
    voiceByProvider: v ? { [v.provider]: v.voiceId } : {},
  };
}

export interface TTSResult { provider: TTSName; contentType: string; stream: ReadableStream<Uint8Array>; tried: { provider: TTSName; error: string }[] }

export class AllTTSFailedError extends Error {
  constructor(public readonly tried: { provider: TTSName; error: string }[]) {
    super(`Bütün TTS sağlayıcıları başarısız: ${tried.map((t) => `${t.provider}: ${t.error}`).join("; ")}`);
    this.name = "AllTTSFailedError";
  }
}

async function withTimeout<T>(fn: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fn(ctrl.signal);
  } finally {
    clearTimeout(timer);
  }
}

export async function synthesizeWithFallback(
  req: Omit<TTSRequest, "voiceId">,
  opts: { order: TTSName[]; voiceByProvider?: Partial<Record<TTSName, string>>; registry?: Record<TTSName, TTSProvider>; timeoutMs?: number },
): Promise<TTSResult> {
  const registry = opts.registry ?? REGISTRY;
  const tried: { provider: TTSName; error: string }[] = [];
  for (const name of opts.order) {
    const p = registry[name];
    if (!p.isConfigured()) {
      tried.push({ provider: name, error: "yapılandırılmamış" });
      continue;
    }
    try {
      const stream = await withTimeout(
        (signal) => p.synthesize({ ...req, voiceId: opts.voiceByProvider?.[name] }, signal),
        opts.timeoutMs ?? TIMEOUTS.ttsFirstAudioMs,
      );
      return { provider: name, contentType: p.contentType, stream, tried };
    } catch (e) {
      tried.push({ provider: name, error: e instanceof TTSProviderError || e instanceof Error ? e.message : String(e) });
    }
  }
  throw new AllTTSFailedError(tried);
}
