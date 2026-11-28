// Canlı STT'den gelen "kullanıcı cümlesi" gerçekten kullanıcının mı? Bilinen sahte kaynaklar:
// 1) Model, sessizlik/gürültüde ipucu prompt'unu ("Iıı, şey, yani…") metin olarak geri döndürür.
// 2) Hoparlörden çıkan karakter sesi mikrofona geri girer (yankı) ve kullanıcı cümlesi sanılır.
//    28 Kasım deneyi: %35 sesle mikrofona giren Derya cümlesi Realtime'da kelimesi kelimesine yazıldı.
import { FILLER_PRESERVING_PROMPT } from "@/lib/stt/postcall/provider";
import { tokenizeTr } from "@/lib/metrics/normalize";

const PROMPT_TOKENS = new Set(tokenizeTr(FILLER_PRESERVING_PROMPT));

export type DropReason = "bos" | "prompt" | "yanki";

/** Bütün kelimeleri ipucu prompt'undan gelen ve en az 3 kelimelik metin → sahte. */
export function isPromptEcho(text: string): boolean {
  const toks = tokenizeTr(text);
  return toks.length >= 3 && toks.every((t) => PROMPT_TOKENS.has(t));
}

/**
 * Kelimelerinin çoğu karakterin cümlesinde geçen metin → hoparlör yankısı.
 * Karakter konuşurken (ya da az önce sustuysa) eşik düşer ve tek kelimelik parçalar da yakalanır.
 */
export function isCharacterEcho(text: string, characterText: string | null, duringPlayback = false): boolean {
  if (!characterText) return false;
  const toks = tokenizeTr(text);
  if (toks.length === 0) return false;
  if (!duringPlayback && toks.length < 3) return false;
  const charToks = new Set(tokenizeTr(characterText));
  const hits = toks.filter((t) => charToks.has(t)).length;
  return hits / toks.length >= (duringPlayback ? 0.5 : 0.7);
}

export function dropReason(text: string, characterText: string | null, duringPlayback = false): DropReason | null {
  if (tokenizeTr(text).length === 0) return "bos";
  if (isPromptEcho(text)) return "prompt";
  if (isCharacterEcho(text, characterText, duringPlayback)) return "yanki";
  return null;
}

export function shouldDropFinal(text: string, characterText: string | null, duringPlayback = false): boolean {
  return dropReason(text, characterText, duringPlayback) !== null;
}
