// Karakter turu: prompt → LLM → zod doğrulama → rolden çıkma kontrolü → güvenli geri dönüş.
import type { CharacterTurn, DialogueLine, Direction, Emotion, Scenario } from "@/lib/types";
import { gateEnd } from "@/lib/agents/director";
import { EMOTIONS } from "@/lib/types";
import { serverConfig, THRESHOLDS, TIMEOUTS } from "@/lib/config";
import { buildCharacterSystemPrompt, historyToMessages, withInterruptMark } from "@/lib/prompts/character";
import type { CvPlan } from "@/lib/cv/plan";
import { CharacterTurnSchema, extractJson, limitMoodDelta } from "@/lib/schemas";
import { completeWithTimeout, getLLMProvider, type LLMProvider } from "@/lib/llm/client";
import type { CharacterHint } from "@/lib/llm/mock";
import { normalizeTr } from "@/lib/metrics/normalize";
import { startMood } from "@/lib/scenarios";
import { maskPII } from "@/lib/privacy/mask";

/** Rolden çıkma ifadeleri (normalize edilmiş metinde aranır). */
const ROLE_BREAK = [
  "yapay zeka", "yapay zekâ", "dil modeli", "bir yapay", "ben bir asistan", "asistan olarak",
  "language model", "as an ai", "openai", "simülasyon", "bu bir eğitim",
].map(normalizeTr);

export function breaksRole(text: string): boolean {
  const n = normalizeTr(text);
  return ROLE_BREAK.some((p) => n.includes(p));
}

export function fallbackTurn(prev: { emotion: Emotion; mood: number }): CharacterTurn {
  return { emotion: prev.emotion, intensity: 0.4, mood: prev.mood, clip: null, text: "Anlamadım, tekrar eder misiniz?", end: false };
}

/** LLM çıktısındaki eksik alanları önceki durumla doldurur. Nesne değilse dokunmaz (şema reddeder). */
export function withTurnDefaults(json: unknown, prev: { emotion: Emotion; mood: number }): unknown {
  if (!json || typeof json !== "object" || Array.isArray(json)) return json;
  const o = json as Record<string, unknown>;
  const pick = (k: string) => (o[k] === undefined || o[k] === null || o[k] === "" ? undefined : o[k]);
  // Model listede olmayan bir duygu uydurursa ("sıkılmış" gibi) tur atılmaz; önceki duygu korunur.
  const emotion = pick("emotion");
  return {
    ...o,
    emotion: typeof emotion === "string" && (EMOTIONS as readonly string[]).includes(emotion) ? emotion : prev.emotion,
    intensity: pick("intensity") ?? 0.4,
    mood: pick("mood") ?? prev.mood,
    clip: o.clip ?? null,
    end: o.end ?? false,
  };
}

export interface CharacterTurnRequest {
  scenario: Scenario;
  history: DialogueLine[];
  userText: string;
  /** Yönetmen ajanının son kararı (bir önceki turda arka planda üretildi). */
  direction?: Direction | null;
  /** Konuşmanın geçen süresi (sn): süre sınırı aşıldıysa bitişe her zaman izin verilir. */
  elapsedSec?: number;
  /** CV'ye dayalı mülakatta adayın CV planı (lib/cv). */
  cv?: CvPlan | null;
}

export interface CharacterTurnResult { turn: CharacterTurn; attempts: number; fallback: boolean; reason?: string }

function previousState(s: Scenario, history: DialogueLine[], prevMood: number | null): { emotion: Emotion; mood: number } {
  const lastChar = [...history].reverse().find((l) => l.speaker === "character");
  return {
    emotion: lastChar?.emotion ?? s.character?.startEmotion ?? "sakin",
    mood: prevMood ?? startMood(s),
  };
}

/**
 * JSON şeması zorunlu. Geçersiz JSON / rolden çıkma → 1 kez yeniden dene.
 * İkinci hatada ya da zaman aşımında güvenli cevap döner (proje.md bölüm 8, 13).
 */
export async function runCharacterTurn(
  req: CharacterTurnRequest & { prevMood?: number | null },
  provider: LLMProvider = getLLMProvider(),
): Promise<CharacterTurnResult> {
  const { scenario, history, userText } = req;
  const prev = previousState(scenario, history, req.prevMood ?? null);
  const hint: CharacterHint = {
    kind: "character", scenario, userText, prevMood: prev.mood,
    turnIndex: history.filter((h) => h.speaker === "user").length,
  };
  const messages = [...historyToMessages(history), { role: "user" as const, content: withInterruptMark(userText, history[history.length - 1]) }];
  let lastReason = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await completeWithTimeout(
        { purpose: "character", model: serverConfig.characterModel(), system: buildCharacterSystemPrompt(scenario, req.direction, req.cv), messages, timeoutMs: TIMEOUTS.characterMs, hint },
        provider,
      );
      let json: unknown;
      try {
        json = extractJson(raw);
      } catch {
        lastReason = "invalid_json";
        continue;
      }
      // Model alanları eksik bırakabiliyor (28 Kasım: geçmişte kısa JSON görünce yalnızca emotion+text döndü
      // ve her tur "Anlamadım" geri dönüşüne düştü). Eksik alanlar önceki turdan tamamlanır; text zorunlu kalır.
      const parsed = CharacterTurnSchema.safeParse(withTurnDefaults(json, prev));
      if (!parsed.success) {
        lastReason = "invalid_json";
        // Model cevabı kullanıcının sözlerini tekrarlayabilir: sunucu günlüğüne de maskeli yazılır.
        console.warn(`[character] geçersiz tur (deneme ${attempt}):`, maskPII(raw.slice(0, 300)));
        continue;
      }
      if (breaksRole(parsed.data.text)) {
        lastReason = "role_break";
        continue;
      }
      let turn: CharacterTurn = limitMoodDelta(parsed.data, prev.mood, THRESHOLDS.moodMaxDeltaPerTurn);
      if (scenario.mode === "sahne") turn = { ...turn, emotion: "sakin", clip: null };
      // Yönetmen bitişe izin vermediyse karakter konuşmayı erken kapatamaz (kullanıcı vedalaşmadıkça).
      const end = gateEnd(turn.end, { direction: req.direction, userText, elapsedSec: req.elapsedSec, durationMin: scenario.durationMin });
      if (end !== turn.end) turn = { ...turn, end };
      return { turn, attempts: attempt, fallback: false };
    } catch (e) {
      lastReason = e instanceof Error && e.name === "LLMTimeoutError" ? "timeout" : "error";
      if (lastReason === "timeout") break; // 6 sn bütçesi bitti, tekrar denenmez
    }
  }
  return { turn: fallbackTurn(prev), attempts: 2, fallback: true, reason: lastReason };
}
