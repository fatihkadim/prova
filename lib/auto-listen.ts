"use client";
// "Otomatik dinleme" tercihi: açıkken karakter susunca mikrofon kendiliğinden dinler;
// kapalıyken yalnızca kullanıcı dinleme dairesine basınca dinler. Tarayıcıda hatırlanır.
import { useSyncExternalStore } from "react";

const KEY = "prova-otomatik-dinleme";
const listeners = new Set<() => void>();

export function readAutoListen(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}

export function writeAutoListen(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* gizli pencere vb.: yalnızca bu sayfada geçerli */
  }
  memo = on;
  listeners.forEach((l) => l());
}

let memo: boolean | null = null;
const snapshot = () => (memo ??= readAutoListen());

export function useAutoListen(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    snapshot,
    () => true,
  );
}
