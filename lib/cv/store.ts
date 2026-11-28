"use client";
// CV planı yalnızca bu sekmede (sessionStorage) tutulur: sekme kapanınca silinir, sunucuda saklanmaz.
// Anahtar temel senaryoya bağlıdır: kadın/erkek mülakatçı değişse de aynı CV kullanılır.
import { useMemo, useSyncExternalStore } from "react";
import { CvPlanSchema, type CvPlan } from "./plan";

const key = (baseId: string) => `prova-cv:${baseId}`;

export function readCvPlan(baseId: string): CvPlan | null {
  try {
    const raw = window.sessionStorage.getItem(key(baseId));
    if (!raw) return null;
    const parsed = CvPlanSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeCvPlan(baseId: string, plan: CvPlan | null) {
  try {
    if (plan) window.sessionStorage.setItem(key(baseId), JSON.stringify(plan));
    else window.sessionStorage.removeItem(key(baseId));
  } catch {
    /* gizli pencere vb.: plan yalnızca bu sayfada kalır */
  }
}

// React bileşenleri için: depo değişince yeniden çizilir (sunucu çiziminde plan yok sayılır).

const listeners = new Set<() => void>();
function notify() {
  listeners.forEach((l) => l());
}

/** Planı yazar ve onu izleyen bileşenleri günceller. */
export function saveCvPlan(baseId: string, plan: CvPlan | null) {
  writeCvPlan(baseId, plan);
  notify();
}

export function useCvPlan(baseId: string): CvPlan | null {
  const raw = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      try {
        return window.sessionStorage.getItem(key(baseId));
      } catch {
        return null;
      }
    },
    () => null,
  );
  return useMemo(() => {
    if (!raw) return null;
    try {
      const parsed = CvPlanSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }, [raw]);
}
