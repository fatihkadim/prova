import type { Metrics, WhisperWord } from "@/lib/types";
import lexicon from "./lexicons/fillers.tr.json";
import { normalizeTr, tokenizeTr } from "./normalize";

const strongSet = new Set(lexicon.strong.map(normalizeTr));
const weakPhrases = lexicon.weak.map((p) => tokenizeTr(p)).sort((a, b) => b.length - a.length);

/** Uzatılmış dolgular: "ıııı", "eeee", "mmmm", "hımm" vb. */
const ELONGATED = /^(ı{2,}|e{2,}|m{2,}|h+ı*m{2,}|ı+m{2,}|a{2,})$/u;

export function isStrongFiller(normalizedToken: string): boolean {
  return strongSet.has(normalizedToken) || ELONGATED.test(normalizedToken);
}

interface Token { norm: string; at: number | null }

function tokensFromWords(words: WhisperWord[]): Token[] {
  const out: Token[] = [];
  for (const w of words) for (const t of tokenizeTr(w.word)) out.push({ norm: t, at: w.start });
  return out;
}

function count(tokens: Token[], speakingTimeSec: number): Metrics["fillers"] {
  const byWord: Record<string, number> = {};
  const weakByWord: Record<string, number> = {};
  const at: number[] = [];
  let total = 0;
  let weakTotal = 0;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!;
    if (isStrongFiller(tok.norm)) {
      total++;
      byWord[tok.norm] = (byWord[tok.norm] ?? 0) + 1;
      if (tok.at !== null) at.push(tok.at);
      continue;
    }
    for (const phrase of weakPhrases) {
      if (phrase.every((p, k) => tokens[i + k]?.norm === p)) {
        const key = phrase.join(" ");
        weakTotal++;
        weakByWord[key] = (weakByWord[key] ?? 0) + 1;
        i += phrase.length - 1;
        break;
      }
    }
  }
  const perMin = speakingTimeSec > 0 ? Math.round((total / (speakingTimeSec / 60)) * 10) / 10 : 0;
  return { total, perMin, byWord, at, weak: { total: weakTotal, byWord: weakByWord } };
}

export function countFillersInWords(words: WhisperWord[], speakingTimeSec: number): Metrics["fillers"] {
  return count(tokensFromWords(words), speakingTimeSec);
}

/** Yazılı mod ya da zaman damgasız kaynak (ör. freya-stt metni) için. */
export function countFillersInText(text: string, speakingTimeSec = 0): Metrics["fillers"] {
  return count(tokenizeTr(text).map((norm) => ({ norm, at: null })), speakingTimeSec);
}
