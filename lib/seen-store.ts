"use client";
// "Bunu gördüm" bayrakları (çerez bilgilendirmesi, tanıtım turları) için tarayıcı deposu.
// useSyncExternalStore ile okunur: sunucuda ve ilk boyamada "görüldü" sayılır, böylece hiçbir şey yanıp sönmez.
import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const memory = new Map<string, string>(); // depolama kapalıysa bu sekmede yine de hatırlansın

function read(key: string): string | null {
  try {
    const v = localStorage.getItem(key);
    if (v !== null) return v;
  } catch { /* depolama kapalı */ }
  return memory.get(key) ?? null;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
}

/** [görüldü mü, görüldü olarak işaretle]. `value` değişirse (ör. metin sürümü) yeniden "görülmedi" olur. */
export function useSeen(key: string, value = "1"): [boolean, () => void] {
  const seen = useSyncExternalStore(subscribe, () => read(key) === value, () => true);
  const mark = useCallback(() => {
    memory.set(key, value);
    try { localStorage.setItem(key, value); } catch { /* yok say */ }
    listeners.forEach((l) => l());
  }, [key, value]);
  return [seen, mark];
}
