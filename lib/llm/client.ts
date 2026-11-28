// Sağlayıcıdan bağımsız JSON çağrısı. LLM_PROVIDER: openai | anthropic | gemini | mock.
import OpenAI from "openai";
import { serverConfig } from "@/lib/config";
import { mockLLM } from "./mock";

export type LLMPurpose =
  | "character" | "evaluator"
  | "director" | "verifier" | "coach" | "trainer" | "scenario" | "learner" | "assistant" | "cv";

/** Anthropic'te cevap uzunluğu sınırı (OpenAI JSON modunda sınır verilmez). */
const MAX_TOKENS: Record<LLMPurpose, number> = {
  character: 400, director: 400, coach: 200, learner: 300,
  evaluator: 4096, verifier: 2048, trainer: 1500, scenario: 4096, assistant: 2048, cv: 1500,
};

export interface LLMMessage { role: "user" | "assistant"; content: string }

export interface LLMRequest {
  /** character/evaluator: ana akış. Diğerleri yardımcı ajanlar (lib/agents). */
  purpose: LLMPurpose;
  model: string;
  system: string;
  messages: LLMMessage[];
  timeoutMs?: number;
  /** Mock sağlayıcının deterministik cevap üretmesi için yapılandırılmış bağlam. */
  hint?: unknown;
}

export interface LLMProvider {
  name: string;
  /** Ham metin döndürür; JSON ayrıştırma ve şema doğrulama çağıranın işidir. */
  complete(req: LLMRequest, signal?: AbortSignal): Promise<string>;
}

export class LLMTimeoutError extends Error {
  constructor(ms: number) {
    super(`LLM ${ms} ms içinde cevap vermedi`);
    this.name = "LLMTimeoutError";
  }
}

const openaiProvider: LLMProvider = {
  name: "openai",
  async complete(req, signal) {
    const client = new OpenAI({ apiKey: serverConfig.openaiApiKey() });
    const res = await client.chat.completions.create(
      {
        model: req.model,
        messages: [{ role: "system", content: req.system }, ...req.messages],
        response_format: { type: "json_object" },
      },
      { signal },
    );
    return res.choices[0]?.message?.content ?? "";
  },
};

const anthropicProvider: LLMProvider = {
  name: "anthropic",
  async complete(req, signal) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal,
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: req.model,
        max_tokens: MAX_TOKENS[req.purpose],
        system: req.system,
        messages: req.messages.length ? req.messages : [{ role: "user", content: "Başla." }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);
    const body = (await res.json()) as { content: { type: string; text?: string }[] };
    return body.content.filter((c) => c.type === "text").map((c) => c.text).join("");
  },
};

const geminiProvider: LLMProvider = {
  name: "gemini",
  async complete() {
    // Açık karar: Gemini LLM adaptörü henüz yazılmadı (yalnızca son yedek canlı STT için planlı).
    throw new Error("Gemini LLM adaptörü uygulanmadı");
  },
};

let override: LLMProvider | null = null;
/** Testler için sağlayıcıyı değiştirir. null → .env'e geri döner. */
export function setLLMProviderForTests(p: LLMProvider | null) {
  override = p;
}

export function getLLMProvider(): LLMProvider {
  if (override) return override;
  switch (serverConfig.llmProvider()) {
    case "mock":
      return mockLLM;
    case "anthropic":
      return anthropicProvider;
    case "gemini":
      return geminiProvider;
    default:
      return openaiProvider;
  }
}

/** Zaman aşımlı çağrı. Zaman aşımında LLMTimeoutError fırlatır. */
export async function completeWithTimeout(req: LLMRequest, provider = getLLMProvider()): Promise<string> {
  if (!req.timeoutMs) return provider.complete(req);
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ctrl.abort();
      reject(new LLMTimeoutError(req.timeoutMs!));
    }, req.timeoutMs);
  });
  try {
    return await Promise.race([provider.complete(req, ctrl.signal), timeout]);
  } catch (e) {
    // abort, sağlayıcının kendi hatasını zaman aşımı hatasından önce fırlatmasına yol açabilir.
    if (ctrl.signal.aborted) throw new LLMTimeoutError(req.timeoutMs);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
