"use client";

import { useEffect } from "react";

/**
 * Tek bir global dinleyici:
 * - .card öğelerine imleç konumunu (--mx/--my) verir → spot ışığı ve kenar parlaması
 * - .tilt öğelerine 3B eğim açısı (--rx/--ry) verir
 * - arka plandaki imleç ışığını (.ambient --cx/--cy) taşır
 */
export function Spotlight() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    if (!fine) return;

    let raf = 0;
    let lastTilt: HTMLElement | null = null;
    let ev: PointerEvent | null = null;

    const frame = () => {
      raf = 0;
      if (!ev) return;
      const { clientX: x, clientY: y, target } = ev;

      const ambient = document.querySelector<HTMLElement>(".ambient");
      ambient?.style.setProperty("--cx", `${x}px`);
      ambient?.style.setProperty("--cy", `${y}px`);

      const el = target instanceof Element ? target : null;
      const card = el?.closest<HTMLElement>(".card");
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${x - r.left}px`);
        card.style.setProperty("--my", `${y - r.top}px`);
      }

      const tilt = reduce ? null : el?.closest<HTMLElement>(".tilt") ?? null;
      if (lastTilt && lastTilt !== tilt) {
        lastTilt.style.setProperty("--rx", "0deg");
        lastTilt.style.setProperty("--ry", "0deg");
      }
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const px = (x - r.left) / r.width - 0.5;
        const py = (y - r.top) / r.height - 0.5;
        tilt.style.setProperty("--rx", `${(-py * 6).toFixed(2)}deg`);
        tilt.style.setProperty("--ry", `${(px * 8).toFixed(2)}deg`);
      }
      lastTilt = tilt;
    };

    const onMove = (e: PointerEvent) => {
      ev = e;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return null;
}
