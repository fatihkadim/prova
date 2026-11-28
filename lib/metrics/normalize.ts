// Türkçe normalizasyon: tr-TR küçük harf, noktalama temizliği, ı/i ayrımı korunur.

/** "Elif'in" → "elifin", "post-op" → "post op", "IIı" → "ııı" */
export function normalizeTr(text: string): string {
  return text
    .normalize("NFC")
    .toLocaleLowerCase("tr-TR")
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeTr(text: string): string[] {
  const n = normalizeTr(text);
  return n === "" ? [] : n.split(" ");
}

/** Cümlelere böl (., !, ?, … sonrası). Boş parçalar atılır. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
