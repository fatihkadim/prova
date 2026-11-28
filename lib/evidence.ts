import type { DialogueLine, Evaluation, EvidenceItem } from "@/lib/types";
import { THRESHOLDS } from "@/lib/config";
import { normalizeTr } from "@/lib/metrics/normalize";

/** Levenshtein benzerliği: 1 − mesafe / uzun olanın uzunluğu. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const m = a.length;
  const n = b.length;
  if (m === 0 || n === 0) return 0;
  let prev = new Array<number>(n + 1);
  let cur = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return 1 - prev[n]! / Math.max(m, n);
}

export interface QuoteMatch { found: boolean; score: number; lineIndex: number | null }

/**
 * Alıntıyı YALNIZCA kullanıcı satırlarında arar. Normalize edilmiş metinde birebir alt dize → 1.0.
 * Aksi halde satırdaki aynı uzunluktaki (±2 kelime) kelime pencereleriyle karakter benzerliği.
 */
export function findQuote(
  quote: string,
  dialogue: DialogueLine[],
  minSimilarity: number = THRESHOLDS.evidenceSimilarity,
): QuoteMatch {
  const q = normalizeTr(quote);
  if (q.length === 0) return { found: false, score: 0, lineIndex: null };
  const qTokens = q.split(" ");
  let best: QuoteMatch = { found: false, score: 0, lineIndex: null };

  dialogue.forEach((line, idx) => {
    if (line.speaker !== "user") return;
    const l = normalizeTr(line.text);
    if (` ${l} `.includes(` ${q} `) || l.includes(q)) {
      if (best.score < 1) best = { found: true, score: 1, lineIndex: idx };
      return;
    }
    const tokens = l.split(" ");
    for (let len = Math.max(1, qTokens.length - 2); len <= qTokens.length + 2; len++) {
      for (let i = 0; i + len <= tokens.length; i++) {
        const s = similarity(q, tokens.slice(i, i + len).join(" "));
        if (s > best.score) best = { found: s >= minSimilarity, score: s, lineIndex: idx };
      }
    }
  });
  if (!best.found) best.lineIndex = best.score >= minSimilarity ? best.lineIndex : null;
  return best;
}

function checkItems(items: EvidenceItem[], dialogue: DialogueLine[]): EvidenceItem[] {
  return items.map((item) => {
    const m = findQuote(item.quote, dialogue);
    const line = m.lineIndex !== null ? dialogue[m.lineIndex] : undefined;
    return {
      ...item,
      evidenceFound: m.found,
      at: item.at ?? (m.found && line ? Math.round(line.t / 100) / 10 : undefined),
    };
  });
}

/**
 * Her kanıt alıntısını transkriptte arar ve evidenceFound alanını doldurur.
 * Öneri (suggestion.original) alıntısı bulunamazsa öneri atılır — uydurma cümle gösterilmez.
 */
export function validateEvidence(evaluation: Evaluation, dialogue: DialogueLine[]): Evaluation {
  return {
    ...evaluation,
    spikes: evaluation.spikes?.map((s) => ({ ...s, evidence: checkItems(s.evidence, dialogue) })),
    sales: evaluation.sales?.map((s) => ({ ...s, evidence: checkItems(s.evidence, dialogue) })),
    star: evaluation.star?.map((s) => ({ ...s, evidence: checkItems(s.evidence, dialogue) })),
    suggestions: evaluation.suggestions.filter((s) => findQuote(s.original, dialogue).found),
  };
}

/** "yapildi"/"kismen" denmiş ama doğrulanmış kanıtı olmayan adım → kanıtsız (puan gösterilmez). */
export function isUnsupported(step: { status?: string; present?: string; evidence: EvidenceItem[] }): boolean {
  const status = step.status ?? step.present;
  if (status === "yapilmadi") return false;
  return !step.evidence.some((e) => e.evidenceFound === true);
}
