"use client";
// Prova tercihleri (vaka sayfasındaki "Prova ayarları"): tarayıcıda hatırlanır, prova ekranı başlarken okur.
// - Otomatik dinleme: açıkken karakter susunca mikrofon kendiliğinden dinler; kapalıyken yalnızca dinleme dairesine basınca.
// - Canlı koç: açıkken prova sırasında adımlar, sıradaki hamle ve anlık uyarılar görünür.
// - Göndermeden önce onayla: açıkken sesli cümle karaktere hemen gitmez; ekranda bekler, düzeltilip "Gönder"le gider.
import { useSyncExternalStore } from "react";

type PrefKey = "prova-otomatik-dinleme" | "prova-canli-koc" | "prova-onayla-gonder";
const DEFAULTS: Record<PrefKey, boolean> = { "prova-otomatik-dinleme": true, "prova-canli-koc": false, "prova-onayla-gonder": true };

const listeners = new Set<() => void>();
const memo = new Map<PrefKey, boolean>();

function readPref(key: PrefKey): boolean {
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? DEFAULTS[key] : v === "1";
  } catch {
    return DEFAULTS[key];
  }
}

function writePref(key: PrefKey, on: boolean) {
  try {
    window.localStorage.setItem(key, on ? "1" : "0");
  } catch {
    /* gizli pencere vb.: yalnızca bu sayfada geçerli */
  }
  memo.set(key, on);
  listeners.forEach((l) => l());
}

function usePref(key: PrefKey): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      if (!memo.has(key)) memo.set(key, readPref(key));
      return memo.get(key)!;
    },
    () => DEFAULTS[key],
  );
}

export const readAutoListen = () => readPref("prova-otomatik-dinleme");
export const writeAutoListen = (on: boolean) => writePref("prova-otomatik-dinleme", on);
export const useAutoListen = () => usePref("prova-otomatik-dinleme");

export const readCoachPref = () => readPref("prova-canli-koc");
export const writeCoachPref = (on: boolean) => writePref("prova-canli-koc", on);
export const useCoachPref = () => usePref("prova-canli-koc");

export const readConfirmSend = () => readPref("prova-onayla-gonder");
export const writeConfirmSend = (on: boolean) => writePref("prova-onayla-gonder", on);
export const useConfirmSend = () => usePref("prova-onayla-gonder");
