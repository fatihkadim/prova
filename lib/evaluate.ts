// Konuşma sonu değerlendirme: prompt → LLM → zod → validateEvidence.
import type { DialogueLine, Evaluation, Metrics, Scenario } from "@/lib/types";
import { serverConfig } from "@/lib/config";
import { buildSpikesEvaluatorPrompt } from "@/lib/prompts/evaluator-spikes";
import { buildStageEvaluatorPrompt } from "@/lib/prompts/evaluator-stage";
import { buildSalesEvaluatorPrompt } from "@/lib/prompts/evaluator-sales";
import { EvaluationSchema, extractJson } from "@/lib/schemas";
import { completeWithTimeout, getLLMProvider, type LLMProvider } from "@/lib/llm/client";
import type { EvaluatorHint } from "@/lib/llm/mock";
import { validateEvidence } from "@/lib/evidence";

export class EvaluationError extends Error {}

export async function runEvaluation(
  scenario: Scenario,
  dialogue: DialogueLine[],
  metrics: Metrics,
  provider: LLMProvider = getLLMProvider(),
): Promise<Evaluation> {
  const system =
    scenario.framework === "SPIKES" ? buildSpikesEvaluatorPrompt(scenario, metrics, dialogue)
    : scenario.framework === "SATIS" ? buildSalesEvaluatorPrompt(scenario, metrics, dialogue)
    : buildStageEvaluatorPrompt(scenario, metrics, dialogue);
  const hint: EvaluatorHint = { kind: "evaluator", scenario, dialogue };
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await completeWithTimeout(
        { purpose: "evaluator", model: serverConfig.evaluatorModel(), system, messages: [{ role: "user", content: "Değerlendirmeyi JSON olarak ver." }], timeoutMs: 60_000, hint },
        provider,
      );
      const parsed = EvaluationSchema.parse(extractJson(raw)) as Evaluation;
      return validateEvidence(parsed, dialogue);
    } catch (e) {
      lastErr = e;
    }
  }
  throw new EvaluationError(`Değerlendirme üretilemedi: ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`);
}
