import type { GazeImportance } from "@/lib/scenarios/gaze-importance";
import type { CharacterTurnLog, DialogueLine, Metrics, Mode, TimelineEvent, WhisperWord } from "@/lib/types";
import { computeWpm } from "./wpm";
import { computeLongPauses } from "./pauses";
import { countFillersInText, countFillersInWords } from "./fillers";
import { computeInterruptions } from "./interruptions";
import { computeSilenceTolerance } from "./silence";
import { computeJargon } from "./jargon";
import { computeMonotony } from "./monotony";
import { computeGaze } from "./gaze";
import { computeMoodCurve } from "./mood";
import { computePlaza } from "./plaza";
import { computeAddress, type Counterpart } from "./address";
import { computeCourtesy } from "./courtesy";

export interface MetricsInput {
  mode: Mode;
  inputMode: "voice" | "text";
  /** Yalnızca kullanıcının mikrofon kaydının whisper kelimeleri (saniye, t0'a göre). */
  words: WhisperWord[];
  timeline: TimelineEvent[];
  dialogue: DialogueLine[];
  characterTurns: CharacterTurnLog[];
  /** whisper düştüyse canlı STT'den tur bazlı yaklaşık hesap. */
  approximate?: boolean;
  /** Karşıdaki kişi (hitap denetimi için): "Ayşe Korkmaz", Hanım. */
  counterpart?: Counterpart;
  /** Senaryo bağlamı: tıbbi jargon yalnızca sağlıkta ölçülür. */
  context?: string;
  /** Kameraya bakışın bu senaryodaki önemi; göz teması ölçüsüyle birlikte saklanır. */
  gazeImportance?: GazeImportance;
  /** Özel gün (bayram): nezaket ölçümünde bayram tebriği beklenir. */
  occasion?: "bayram";
}

/** Bütün sayısal metrikler kodla hesaplanır, LLM'e hazır verilir (proje.md 0.5). */
export function computeMetrics(input: MetricsInput): Metrics {
  const { mode, inputMode, words, timeline, dialogue, characterTurns } = input;
  const moodCurve = computeMoodCurve(characterTurns, timeline);
  const jargon = mode === "zor-konusma" && (input.context ?? "saglik") === "saglik" ? computeJargon(dialogue) : undefined;
  // Türkçeye özgü: plaza dili ve hitap. Konuşma metninden hesaplanır; yazılı modda da geçerli.
  const plaza = computePlaza(dialogue);
  const address = computeAddress(dialogue, input.counterpart);
  const courtesy = computeCourtesy(dialogue, { context: input.context ?? (mode === "zor-konusma" ? "saglik" : mode === "satis" ? "satis" : "mulakat"), occasion: input.occasion });

  if (inputMode === "text") {
    const userText = dialogue.filter((d) => d.speaker === "user").map((d) => d.text).join(" ");
    return {
      measured: false,
      speakingTimeSec: 0,
      wpm: 0,
      longPauses: { count: 0, items: [] },
      fillers: countFillersInText(userText),
      jargon,
      plaza,
      address,
      courtesy,
      moodCurve,
    };
  }

  const { wpm, speakingTimeSec } = computeWpm(words, timeline);
  const metrics: Metrics = {
    measured: true,
    speakingTimeSec: Math.round(speakingTimeSec * 10) / 10,
    wpm,
    longPauses: computeLongPauses(words, timeline),
    fillers: countFillersInWords(words, speakingTimeSec),
    plaza,
    address,
    courtesy,
    moodCurve,
  };
  if (input.approximate) metrics.approximate = true;
  // Göz teması her senaryoda ölçülür (kamera açıksa); örnek yoksa alan hiç eklenmez.
  const gaze = computeGaze(timeline);
  if (gaze) metrics.gaze = input.gazeImportance ? { ...gaze, importance: input.gazeImportance } : gaze;
  if (mode === "zor-konusma") {
    metrics.interruptions = computeInterruptions(timeline);
    metrics.silenceTolerance = computeSilenceTolerance(words, timeline);
    metrics.jargon = jargon;
  } else if (mode === "satis") {
    // Satışta müşterinin sözünü kesmek de güveni zedeler; tıbbi jargon listesi burada geçerli değil.
    metrics.interruptions = computeInterruptions(timeline);
  } else {
    const monotony = computeMonotony(timeline);
    if (monotony) metrics.monotony = monotony;
  }
  return metrics;
}
