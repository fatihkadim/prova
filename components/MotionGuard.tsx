"use client";

import { useEffect } from "react";

const KEY = "prova-motion";
const MIN_FPS = 40;

/** Ortalama kare hızı düşükse (zayıf ekran kartı / donanım hızlandırma kapalı) arka plan hareketi durdurulmalı mı? */
export function shouldReduceMotion(frameIntervalsMs: number[], minFps = MIN_FPS): boolean {
  if (frameIntervalsMs.length < 10) return false;
  const avg = frameIntervalsMs.reduce((a, b) => a + b, 0) / frameIntervalsMs.length;
  return 1000 / avg < minFps;
}

/**
 * Sayfa açıldıktan sonra ~2 sn kare hızını ölçer. Makine yetişemiyorsa <html data-motion="low"> koyar;
 * CSS bu durumda arka plandaki ışık kürelerinin hareketini durdurur (görünüm aynı kalır, yalnız süzülme durur).
 * Karar oturum boyunca hatırlanır, sonraki sayfalar baştan hafif açılır. Hızlı makinelerde hiçbir şey değişmez.
 */
export function MotionGuard() {
  useEffect(() => {
    const root = document.documentElement;
    try {
      if (sessionStorage.getItem(KEY) === "low") {
        root.dataset.motion = "low";
        return;
      }
    } catch {}

    let raf = 0;
    const start = window.setTimeout(() => {
      // Arka plandaki sekmede tarayıcı kareleri kısar; o ölçüm yanıltır.
      if (document.hidden) return;
      const intervals: number[] = [];
      let last = performance.now();
      const end = last + 2000;
      const tick = (now: number) => {
        if (document.hidden) return;
        intervals.push(now - last);
        last = now;
        if (now < end) raf = requestAnimationFrame(tick);
        else if (shouldReduceMotion(intervals.slice(1))) {
          root.dataset.motion = "low";
          try {
            sessionStorage.setItem(KEY, "low");
          } catch {}
        }
      };
      raf = requestAnimationFrame(tick);
    }, 1200); // giriş animasyonları bitsin

    return () => {
      window.clearTimeout(start);
      cancelAnimationFrame(raf);
    };
  }, []);

  return null;
}
