// Tarayıcı tarafı fabrika. Sağlayıcı adı sunucudan (LIVE_STT_PROVIDER) sayfaya prop olarak gelir.
import type { LiveSTTName, LiveSTTProvider } from "./provider";
import { FreyaWsSTT } from "./freya-ws";
import { OpenAIRealtimeSTT } from "./openai-realtime";
import { MockLiveSTT } from "./mock";

export interface LiveSTTClientConfig {
  provider: LiveSTTName;
  wsProxyPort: number;
  freyaTurnSettleMs: number;
  mockFailAfterMs?: number;
}

export function createLiveSTT(cfg: LiveSTTClientConfig, now: () => number): LiveSTTProvider {
  switch (cfg.provider) {
    case "freya-ws":
      return new FreyaWsSTT({ proxyUrl: `ws://${location.hostname}:${cfg.wsProxyPort}`, settleMs: cfg.freyaTurnSettleMs }, now);
    case "openai-realtime":
      return new OpenAIRealtimeSTT(now);
    case "gemini-live":
      // Açık karar: Gemini Live son yedek, henüz uygulanmadı → realtime'a düş.
      return new OpenAIRealtimeSTT(now);
    default:
      return new MockLiveSTT({ failAfterMs: cfg.mockFailAfterMs }, now);
  }
}

export type { LiveSTTName, LiveSTTProvider };
