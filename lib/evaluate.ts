// Konuşma sonu değerlendirme: prompt → LLM → zod → validateEvidence → kanıt denetçisi (lib/agents/verifier.ts).
import type { DialogueLine, Evaluation, EvaluationReview, Metrics, Scenario } from "@/lib/types";
import { serverConfig } from "@/lib/config";
import { buildSpikesEvaluatorPrompt } from "@/lib/prompts/evaluator-spikes";
import { buildStageEvaluatorPrompt } from "@/lib/prompts/evaluator-stage";
import { buildSalesEvaluatorPrompt } from "@/lib/prompts/evaluator-sales";
import { EvaluationSchema, extractJson } from "@/lib/schemas";
import { completeWithTimeout, getLLMProvider, type LLMProvider } from "@/lib/llm/client";
import type { EvaluatorHint } from "@/lib/llm/mock";
import { validateEvidence } from "@/lib/evidence";
import { applyIssues, deterministicIssues, feedbackSection, revisionDiff, runVerifier, type ReviewIssue } from "@/lib/agents/verifier";

export class EvaluationError extends Error {}

function evaluatorPrompt(scenario: Scenario, metrics: Metrics, dialogue: DialogueLine[]): string {
  return scenario.framework === "SPIKES" ? buildSpikesEvaluatorPrompt(scenario, metrics, dialogue)
    : scenario.framework === "SATIS" ? buildSalesEvaluatorPrompt(scenario, metrics, dialogue)
    : buildStageEvaluatorPrompt(scenario, metrics, dialogue);
}

/** Tek değerlendirme turu (geçersiz JSON'da 1 kez yeniden dener). Alıntılar transkriptte doğrulanır. */
async function evaluateOnce(system: string, scenario: Scenario, dialogue: DialogueLine[], provider: LLMProvider): Promise<Evaluation> {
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

/**
 * Değerlendirme + kanıt denetimi:
 * 1) Değerlendirici karneyi yazar, alıntılar transkriptte aranır.
 * 2) Denetçi (kod + ajan) sorunları bulur. Sorun yoksa karne olduğu gibi döner.
 * 3) Sorun varsa değerlendirici denetçi notuyla karneyi BİR KEZ yeniden yazar; denetçi yeniden bakar ve kalan
 *    sorunları doğrudan düzeltir. Yeniden yazma başarısız olursa ilk karneye ajan düzeltmeleri uygulanır.
 * Denetçi çalışamazsa (kapalı / zaman aşımı) karne yine döner; review.verified = false olur.
 */
export async function runEvaluation(
  scenario: Scenario,
  dialogue: DialogueLine[],
  metrics: Metrics,
  provider: LLMProvider = getLLMProvider(),
): Promise<Evaluation> {
  const system = evaluatorPrompt(scenario, metrics, dialogue);
  const first = await evaluateOnce(system, scenario, dialogue, provider);
  const checkedAt = () => new Date().toISOString();
  const review = (r: Omit<EvaluationReview, "checkedAt">): EvaluationReview => ({ ...r, checkedAt: checkedAt() });

  const agentIssues = await runVerifier(scenario, dialogue, first, provider);
  const issues: ReviewIssue[] = mergeIssues(deterministicIssues(first), agentIssues ?? []);
  if (issues.length === 0) return { ...first, review: review({ verified: agentIssues !== null, revised: false, corrections: [] }) };

  let second: Evaluation | null = null;
  try {
    second = await evaluateOnce(system + feedbackSection(issues), scenario, dialogue, provider);
  } catch {
    second = null;
  }
  if (!second) {
    // Yeniden yazılamadı: yalnızca ajanın gerekçeli düzeltmeleri uygulanır (kodun "kanıtsız" bulguları zaten
    // karnede "kanıt doğrulanamadı" olarak görünür).
    const applied = applyIssues(first, agentIssues ?? []);
    return { ...applied.evaluation, review: review({ verified: agentIssues !== null, revised: false, corrections: applied.corrections }) };
  }
  const revisedBy = revisionDiff(first, second, issues);
  const remaining = await runVerifier(scenario, dialogue, second, provider);
  const applied = applyIssues(second, remaining ?? []);
  return {
    ...applied.evaluation,
    review: review({ verified: agentIssues !== null || remaining !== null, revised: true, corrections: [...revisedBy, ...applied.corrections] }),
  };
}

/** Aynı adım için hem kod hem ajan sorun bulduysa ajanın (gerekçeli) bulgusu kalır. */
function mergeIssues(code: ReviewIssue[], agent: ReviewIssue[]): ReviewIssue[] {
  const key = (i: ReviewIssue) => `${i.section}/${i.key}`;
  const agentKeys = new Set(agent.map(key));
  return [...agent, ...code.filter((i) => !agentKeys.has(key(i)))];
}
