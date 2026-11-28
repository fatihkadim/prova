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

/** Duygu rozeti renkleri (tailwind sınıfları). */
export const EMOTION_TONE: Record<Emotion, string> = {
  sakin: "bg-teal-100 text-teal-900",
  rahatlamis: "bg-emerald-100 text-emerald-900",
  endiseli: "bg-amber-100 text-amber-900",
  uzgun: "bg-sky-100 text-sky-900",
  agliyor: "bg-rose-100 text-rose-800",
  ofkeli: "bg-red-100 text-red-800",
  sokta: "bg-violet-100 text-violet-900",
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
