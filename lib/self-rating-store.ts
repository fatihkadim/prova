"use client";
// Öz değerlendirme puanının tarayıcıdaki deposu. SelfRating yazar, SurveyGate okur;
// ikisi aynı abonelik üzerinden birlikte güncellenir.
import { useCallback, useSyncExternalStore } from "react";

const KEY = (id: string) => `prova-self-rating:${id}`;
const listeners = new Set<() => void>();
const memory = new Map<string, number>(); // depolama kapalıysa bu sekmede yine de çalışsın

function read(id: string): number | null {
  try {
    const v = Number(localStorage.getItem(KEY(id)));
    if (v >= 1 && v <= 5) return v;
  } catch { /* depolama kapalı */ }
  return memory.get(id) ?? null;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
}

/** [seçilen puan | null, puanı kaydet]. Sunucuda her zaman null döner. */
export function useSelfRating(sessionId: string): [number | null, (v: number) => void] {
  const value = useSyncExternalStore(subscribe, () => read(sessionId), () => null);
  const set = useCallback((v: number) => {
    memory.set(sessionId, v);
    try { localStorage.setItem(KEY(sessionId), String(v)); } catch { /* yok say */ }
    listeners.forEach((l) => l());
  }, [sessionId]);
  return [value, set];
}
