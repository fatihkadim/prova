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

/**
 * Kredisi/kotası biten sağlayıcı bir süre atlanır: her turda önce onu deneyip hata almak sesi ~1 sn geciktiriyordu.
 * Yalnızca bakiye/kota/yetki hataları (401/402/403/429 ya da gövdede "credit"/"quota") sayılır; ağ hatası sayılmaz.
 */
export const EXHAUSTED_SKIP_MS = 10 * 60_000;
const exhaustedUntil = new Map<TTSName, number>();
export function isExhaustedError(e: unknown): boolean {
  if (!(e instanceof TTSProviderError)) return false;
  return [401, 402, 403, 429].includes(e.status ?? 0) || /credit|quota|insufficient/i.test(e.message);
}
export function resetTtsHealthForTests() {
  exhaustedUntil.clear();
}

/** Tercih edilen sağlayıcı başta olacak şekilde zincir. mock seçiliyse yalnızca mock. */
export function providerOrder(preferred: TTSName): TTSName[] {
  if (preferred === "mock") return ["mock"];
  return [preferred, ...CHAIN.filter((n) => n !== preferred)];
}

/**
 * Ses, senaryoda seçilen karşı kişiden gelir (character.voice ya da Sahne'de interviewer.voice):
 * sağlayıcı o sesin sağlayıcısıdır; hata olursa zincirdeki sıradakine, o sağlayıcıdaki aynı cinsiyette
 * yedek sesle geçilir (fallback*). ELEVENLABS_VOICE_<AD> ortam değişkeni ElevenLabs sesini yerelde değiştirir.
 * Senaryoda ses yoksa TTS_PROVIDER + FREYA_VOICE.
 */
export function resolveVoice(scenario: Scenario | undefined): { preferred: TTSName; voiceByProvider: Partial<Record<TTSName, string>> } {
  const envPreferred = serverConfig.ttsProvider();
  if (envPreferred === "mock") return { preferred: "mock", voiceByProvider: {} };
  const v = scenario?.character?.voice ?? scenario?.interviewer?.voice;
  if (!v) return { preferred: envPreferred, voiceByProvider: {} };
  const voiceByProvider: Partial<Record<TTSName, string>> = { [v.provider]: v.voiceId };
  // Yedekler: ana sağlayıcı düşerse karakter aynı cinsiyette bir sesle konuşmaya devam eder.
  if (v.provider !== "freya" && v.fallbackFreyaVoiceId) voiceByProvider.freya = v.fallbackFreyaVoiceId;
  if (v.provider !== "elevenlabs" && v.fallbackElevenlabsVoiceId) voiceByProvider.elevenlabs = v.fallbackElevenlabsVoiceId;
  if (v.provider !== "openai" && v.fallbackOpenaiVoice) voiceByProvider.openai = v.fallbackOpenaiVoice;
  if (voiceByProvider.elevenlabs) {
    const name = scenario?.character?.name ?? scenario?.interviewer?.name;
    const override = serverConfig.elevenlabsVoiceOverride(name);
    if (override) voiceByProvider.elevenlabs = override;
  }
  return { preferred: v.provider, voiceByProvider };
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
    // Son sağlayıcı her zaman denenir (hepsi "bitti" işaretliyse bile ses tamamen kesilmesin).
    const isLast = name === opts.order[opts.order.length - 1];
    if (!isLast && (exhaustedUntil.get(name) ?? 0) > Date.now()) {
      tried.push({ provider: name, error: "kredi/kota bitti (geçici olarak atlandı)" });
      continue;
    }
    try {
      const stream = await withTimeout(
        (signal) => p.synthesize({ ...req, voiceId: opts.voiceByProvider?.[name] }, signal),
        opts.timeoutMs ?? TIMEOUTS.ttsFirstAudioMs,
      );
      return { provider: name, contentType: p.contentType, stream, tried };
    } catch (e) {
      if (isExhaustedError(e)) {
        if (!exhaustedUntil.has(name) || (exhaustedUntil.get(name) ?? 0) < Date.now()) console.warn(`[tts] ${name} kredi/kota hatası; ${EXHAUSTED_SKIP_MS / 60_000} dk atlanacak: ${(e as Error).message.slice(0, 160)}`);
        exhaustedUntil.set(name, Date.now() + EXHAUSTED_SKIP_MS);
      }
      tried.push({ provider: name, error: e instanceof TTSProviderError || e instanceof Error ? e.message : String(e) });
    }
  }
  throw new AllTTSFailedError(tried);
}
