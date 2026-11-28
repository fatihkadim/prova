// Plaza dili: Türkçe konuşmaya karışan İngilizce iş kelimeleri ("toplantıyı setleyelim", "feedback vermek").
// Her bulgu Türkçe karşılığıyla birlikte döner; karnede "Bunun yerine" önerisi olarak gösterilir.
import type { DialogueLine, Metrics } from "@/lib/types";
import lexicon from "./lexicons/plaza.tr.json";
import { splitSentences, tokenizeTr } from "./normalize";

// Büyük harfle başlayan İngilizce kelimede tr-TR küçültme "I"yı "ı" yapar ("Insight" → "ınsight"): karşılaştırma
// için ı/i eşitlenir. Bu listede ı/i ayrımı anlam değiştirmez.
const fold = (t: string) => t.replace(/ı/g, "i");

const entries = lexicon.items
  .flatMap((it) => it.stems.map((s) => ({ term: it.term, alt: it.alt, tokens: tokenizeTr(s).map(fold) })))
  .sort((a, b) => b.tokens.length - a.tokens.length);

/** Cümledeki plaza kelimeleri. Son kelime önek olarak eşleşir ("setleyelim" → "setle"); aynı terim bir kez sayılır. */
export function findPlazaInSentence(sentence: string): { term: string; alt: string }[] {
  const tokens = tokenizeTr(sentence).map(fold);
  const used = new Array<boolean>(tokens.length).fill(false);
  const found = new Map<string, { alt: string; pos: number }>();
  for (const { term, alt, tokens: st } of entries) {
    for (let i = 0; i + st.length <= tokens.length; i++) {
      if (used.slice(i, i + st.length).some(Boolean)) continue;
      const ok = st.every((p, k) => (k === st.length - 1 ? tokens[i + k]!.startsWith(p) : tokens[i + k] === p));
      if (ok) {
        if (!found.has(term)) found.set(term, { alt, pos: i });
        for (let k = 0; k < st.length; k++) used[i + k] = true;
      }
    }
  }
  // Cümledeki sırayla
  return [...found].sort((a, b) => a[1].pos - b[1].pos).map(([term, v]) => ({ term, alt: v.alt }));
}

/** Yalnızca kullanıcı satırları taranır. at = saniye. */
export function computePlaza(dialogue: DialogueLine[]): NonNullable<Metrics["plaza"]> {
  const out: NonNullable<Metrics["plaza"]> = [];
  for (const line of dialogue) {
    if (line.speaker !== "user") continue;
    for (const sentence of splitSentences(line.text)) {
      for (const f of findPlazaInSentence(sentence)) out.push({ term: f.term, alternative: f.alt, at: line.t / 1000, sentence });
    }
  }
  return out;
}
