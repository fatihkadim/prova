// Arayüz metinleri ve etiketleri (Türkçe).
import type { Emotion, StepStatus } from "@/lib/types";

export const EMOTION_LABEL: Record<Emotion, string> = {
  sakin: "Sakin",
  endiseli: "Endişeli",
  uzgun: "Üzgün",
  agliyor: "Ağlıyor",
  ofkeli: "Öfkeli",
  sokta: "Şokta",
  rahatlamis: "Rahatlamış",
};

/** Duygu rozetindeki nokta rengi (tailwind sınıfı); rozetin kendisi cam (chip). */
export const EMOTION_DOT: Record<Emotion, string> = {
  sakin: "bg-teal-400",
  rahatlamis: "bg-emerald-400",
  endiseli: "bg-amber-400",
  uzgun: "bg-sky-400",
  agliyor: "bg-rose-400",
  ofkeli: "bg-red-500",
  sokta: "bg-violet-400",
};

export const STATUS_LABEL: Record<StepStatus, string> = {
  yapildi: "yapıldı",
  kismen: "kısmen",
  yapilmadi: "yapılmadı",
};

export const STATUS_DOT: Record<StepStatus, string> = {
  yapildi: "bg-emerald-700",
  kismen: "bg-amber-500",
  yapilmadi: "bg-red-600",
};

export const DIFFICULTY_LABEL = { sakin: "Sakin", endiseli: "Endişeli", ofkeli: "Öfkeli" } as const;

export function fmtSec(sec: number): string {
  return sec.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
}

export function mmssFromSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
