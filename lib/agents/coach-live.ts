// Canlı koçun istemcide çalışan parçaları (dil modeli yok, anında):
// 1) Çerçevenin adımları (SPIKES / satış / STAR / sunum): koç hangi adımın yapıldığını ve sıradakini işaretler.
// 2) Konuşurken anlık uyarı: kullanıcı daha cümlesini bitirmeden canlı yazıya bakılır (plaza dili, "sen" hitabı,
//    dolgu kelimesi yığılması, çok uzun konuşma). Uyarı o an ekranda belirir; kullanıcı düzeltebilir.
import type { Framework } from "@/lib/types";
import { SALES_LABELS, SPIKES_LABELS } from "@/lib/types";
import { findPlazaInSentence } from "@/lib/metrics/plaza";
import { addressMarks } from "@/lib/metrics/address";
import { tokenizeTr } from "@/lib/metrics/normalize";
import fillers from "@/lib/metrics/lexicons/fillers.tr.json";

export interface CoachStep { key: string; label: string }

export const COACH_STEPS: Record<Framework, CoachStep[]> = {
  SPIKES: Object.entries(SPIKES_LABELS).map(([key, label]) => ({ key, label })),
  SATIS: Object.entries(SALES_LABELS).map(([key, label]) => ({ key, label })),
  STAR: [
    { key: "S", label: "Durum" },
    { key: "T", label: "Görev" },
    { key: "A", label: "Kendi eyleminiz" },
    { key: "R", label: "Ölçülebilir sonuç" },
  ],
  SUNUM: [
    { key: "GIRIS", label: "Net giriş" },
    { key: "NOKTA", label: "Ana noktalar" },
    { key: "ORNEK", label: "Somut örnek" },
    { key: "KAPANIS", label: "Güçlü kapanış" },
  ],
};

export interface LiveNudge { text: string; kind: "plaza" | "hitap" | "dolgu" | "uzun" }

const STRONG_FILLERS = new Set(fillers.strong);
/** Tek konuşmada bu kadar kelimeyi geçince "toparlayın" denir (sahnede/mülakatta cevaplar daha uzun olabilir). */
const LONG_WORDS = { default: 90, sahne: 140 };

/**
 * Kullanıcının şu an söylemekte olduğu cümleye (canlı yazı) göre tek bir anlık uyarı. Yoksa null.
 * Öncelik: plaza dili > "sen" hitabı > dolgu yığılması > uzun konuşma.
 */
export function liveNudge(partial: string, opts: { stage?: boolean } = {}): LiveNudge | null {
  const text = partial.trim();
  if (!text) return null;
  const plaza = findPlazaInSentence(text)[0];
  if (plaza) return { kind: "plaza", text: `“${plaza.term}” yerine “${plaza.alt.split(",")[0]}” deyin.` };
  if (addressMarks(text).sen > 0) return { kind: "hitap", text: "Karşınızdakine “siz” diye hitap edin." };
  const tokens = tokenizeTr(text);
  const counts = new Map<string, number>();
  for (const t of tokens) if (STRONG_FILLERS.has(t)) counts.set(t, (counts.get(t) ?? 0) + 1);
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  if (total >= 3) {
    const [top, n] = [...counts].sort((a, b) => b[1] - a[1])[0]!;
    return { kind: "dolgu", text: `Dolgu kelimesi arttı (“${top}” ×${n}): kısa bir duraklama, “${top}” demekten iyidir.` };
  }
  if (tokens.length > (opts.stage ? LONG_WORDS.sahne : LONG_WORDS.default)) {
    return { kind: "uzun", text: "Uzun oldu: ana fikri tek cümleyle toparlayıp sözü bırakın." };
  }
  return null;
}
