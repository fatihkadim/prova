import type { DialogueLine, Metrics } from "@/lib/types";
import lexicon from "./lexicons/jargon.tr.json";
import { splitSentences, tokenizeTr } from "./normalize";

const stems = lexicon.stems
  .map((s) => ({ term: s, tokens: tokenizeTr(s) }))
  .sort((a, b) => b.tokens.length - a.tokens.length);
const acronyms = new Set(lexicon.acronyms);

/** Kısaltmalar büyük harfe duyarlı tam eşleşir ("MI" ≠ soru eki "mi"). Kesme işaretinden sonrası atılır. */
function acronymIn(rawToken: string): string | null {
  const base = rawToken.split(/['’]/)[0]!.replace(/[^\p{L}\p{N}]/gu, "");
  return acronyms.has(base) ? base : null;
}

/** Kök eşleşmesi: son kelime önek olarak eşleşir ("prognozu" → "prognoz"). */
export function findJargonInSentence(sentence: string): string[] {
  const found: string[] = [];
  const tokens = tokenizeTr(sentence);
  const used = new Array<boolean>(tokens.length).fill(false);
  for (const { term, tokens: st } of stems) {
    for (let i = 0; i + st.length <= tokens.length; i++) {
      if (used.slice(i, i + st.length).some(Boolean)) continue;
      const ok = st.every((p, k) => (k === st.length - 1 ? tokens[i + k]!.startsWith(p) : tokens[i + k] === p));
      if (ok) {
        found.push(term);
        for (let k = 0; k < st.length; k++) used[i + k] = true;
      }
    }
  }
  for (const raw of sentence.split(/\s+/)) {
    const a = acronymIn(raw);
    if (a) found.push(a);
  }
  return found;
}

/** Yalnızca kullanıcı satırları taranır. at = saniye. */
export function computeJargon(dialogue: DialogueLine[]): NonNullable<Metrics["jargon"]> {
  const out: { term: string; at: number; sentence: string }[] = [];
  for (const line of dialogue) {
    if (line.speaker !== "user") continue;
    for (const sentence of splitSentences(line.text)) {
      for (const term of findJargonInSentence(sentence)) out.push({ term, at: line.t / 1000, sentence });
    }
  }
  return out;
}
