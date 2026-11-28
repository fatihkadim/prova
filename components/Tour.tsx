"use client";
// Tanıtım turu (driver.js mantığı, kendi temamızla): ekran kararır, sıradaki öğenin çevresi oyulur ve vurgu
// öğeden öğeye kayarak gider; yanında açıklama balonu durur. Klavye: ← → Enter Esc. Hareket azaltma tercihine uyar.
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { tourFor, type TourDef, type TourSide, type TourStep } from "@/lib/tour/steps";
import { tourKey, type TourId } from "@/lib/tour/keys";
import { useSeen } from "@/lib/seen-store";
import { COOKIE_NOTICE_KEY, COOKIE_NOTICE_VERSION } from "@/lib/legal/cookies";

/** İlk ziyarette tura davet edilen sayfalar (diğerlerinde tur yalnızca "?" düğmesiyle açılır). */
const INVITE: TourId[] = ["ana", "egitmen"];
const PAD = 8; // vurgunun öğeden taşma payı
const GAP = 14; // balon ile vurgu arası
const MARGIN = 12; // ekran kenarı payı

interface Box { top: number; left: number; width: number; height: number }

function isVisible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return el.getClientRects().length > 0 && r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}

function resolve(step: TourStep): Element | null {
  if (!step.target) return null;
  const el = document.querySelector(step.target);
  return el && isVisible(el) ? el : null;
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** TopBar'daki "?" düğmesi + ilk ziyaret daveti + tur katmanı. Bu adreste tur yoksa hiçbir şey çizmez. */
export function TourLauncher() {
  const path = usePathname() ?? "/";
  const def = tourFor(path);
  if (!def) return null;
  return <TourControl key={def.id} def={def} />;
}

function TourControl({ def }: { def: TourDef }) {
  const [open, setOpen] = useState(false);
  const [seen, markSeen] = useSeen(tourKey(def.id));
  const [noticeSeen] = useSeen(COOKIE_NOTICE_KEY, COOKIE_NOTICE_VERSION);
  // Davet, çerez bilgilendirmesi kapandıktan sonra gelir (dar ekranda üst üste binmesinler).
  const invite = !open && !seen && noticeSeen && INVITE.includes(def.id);

  const close = useCallback(() => {
    setOpen(false);
    markSeen();
  }, [markSeen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="glass inline-flex h-10 w-10 items-center justify-center rounded-full text-fg transition-transform duration-300 hover:scale-105 active:scale-95"
        aria-label="Bu sayfanın tanıtım turunu başlat"
        title={def.label}
        data-testid="tour-start"
        data-no-progress
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="9.5" />
          <path d="M9.6 9.3a2.5 2.5 0 0 1 4.85.85c0 1.65-2.45 2.2-2.45 3.6" />
          <path d="M12 17.2h.01" />
        </svg>
      </button>
      {invite && typeof document !== "undefined" && createPortal(
        <aside className="tour-invite glass fixed bottom-4 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-3xl p-5 text-sm shadow-2xl print:hidden" role="region" aria-label="Tanıtım turu daveti" data-testid="tour-invite">
          <p className="font-semibold">Prova&apos;yı bir dakikada tanıyın</p>
          <p className="mt-1.5 text-muted">Kısa bir turla ekrandaki her şeyin ne işe yaradığını gösterelim.</p>
          <div className="mt-4 flex items-center gap-2">
            <button type="button" className="btn-primary px-4 py-1.5 text-sm" onClick={() => setOpen(true)} data-testid="tour-invite-start">Turu başlat</button>
            <button type="button" className="btn-outline px-4 py-1.5 text-sm" onClick={markSeen} data-testid="tour-invite-later">Sonra</button>
          </div>
        </aside>,
        document.body,
      )}
      {open && createPortal(<TourOverlay def={def} onClose={close} />, document.body)}
    </>
  );
}

function TourOverlay({ def, onClose }: { def: TourDef; onClose: () => void }) {
  // Açılış anında sayfada görünen adımlar (gizli ya da olmayan hedefler atlanır).
  const steps = useMemo(() => def.steps.filter((s) => !s.target || resolve(s)), [def]);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const step = steps[i];
  const last = i === steps.length - 1;

  // Kapanınca odağı turu açan öğeye geri ver.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    return () => prev?.focus?.();
  }, []);

  // Hedefi ekrana getir ve konumunu izle (kaydırma animasyonu boyunca, kaydırmada, boyut değişince).
  useEffect(() => {
    if (!step) return;
    // Adım değişirken vurgu ve balon kayarak gitsin; sonra kullanıcı kaydırırken gecikmeden izlesin.
    const root = rootRef.current;
    root?.setAttribute("data-moving", "");
    const settle = window.setTimeout(() => root?.removeAttribute("data-moving"), 950);
    const el = resolve(step);
    if (!el) {
      const raf = requestAnimationFrame(() => setBox(null));
      return () => { cancelAnimationFrame(raf); window.clearTimeout(settle); };
    }
    const r0 = el.getBoundingClientRect();
    const fits = r0.top >= 80 && r0.bottom <= innerHeight - 40;
    if (!fits) el.scrollIntoView({ block: "center", inline: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox((b) => (b && b.top === r.top && b.left === r.left && b.width === r.width && b.height === r.height ? b : { top: r.top, left: r.left, width: r.width, height: r.height }));
    };
    let raf = 0;
    const until = performance.now() + 900;
    const follow = () => {
      measure();
      if (performance.now() < until) raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("scroll", measure, { capture: true, passive: true });
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      ro.disconnect();
      window.removeEventListener("scroll", measure, { capture: true });
      window.removeEventListener("resize", measure);
    };
  }, [step]);

  // Balonu hedefin yanına yerleştir; sığmazsa karşı tarafa, o da olmazsa alta/üste geç; ekrandan taşırma.
  // Konum doğrudan DOM'a yazılır (her kaydırmada yeniden çizim olmasın).
  useLayoutEffect(() => {
    const pop = popRef.current;
    if (!pop) return;
    const setPos = ({ top, left, side }: { top: number; left: number; side: TourSide | "center" }) => {
      pop.style.top = `${Math.round(top)}px`;
      pop.style.left = `${Math.round(left)}px`;
      pop.dataset.side = side;
      if (box && side !== "center") {
        // Ok, balonun hedefe bakan kenarında ve hedefin ortasına hizalı dursun.
        const along = side === "top" || side === "bottom" ? box.left + box.width / 2 - left : box.top + box.height / 2 - top;
        const max = (side === "top" || side === "bottom" ? pop.offsetWidth : pop.offsetHeight) - 22;
        pop.style.setProperty("--arrow", `${Math.min(Math.max(22, along), max)}px`);
      }
      pop.dataset.ready = "1";
    };
    const pw = pop.offsetWidth;
    const ph = pop.offsetHeight;
    const vw = innerWidth;
    const vh = innerHeight;
    if (!box) {
      setPos({ top: Math.max(MARGIN, (vh - ph) / 2), left: Math.max(MARGIN, (vw - pw) / 2), side: "center" });
      return;
    }
    const hb = { top: box.top - PAD, left: box.left - PAD, right: box.left + box.width + PAD, bottom: box.top + box.height + PAD };
    const room: Record<TourSide, boolean> = {
      bottom: vh - hb.bottom - GAP >= ph + MARGIN,
      top: hb.top - GAP >= ph + MARGIN,
      right: vw - hb.right - GAP >= pw + MARGIN,
      left: hb.left - GAP >= pw + MARGIN,
    };
    const want = step?.side ?? "bottom";
    const opposite: Record<TourSide, TourSide> = { top: "bottom", bottom: "top", left: "right", right: "left" };
    const order: TourSide[] = [want, opposite[want], "bottom", "top", "right", "left"];
    const side = order.find((s) => room[s]) ?? (vh - hb.bottom > hb.top ? "bottom" : "top");
    const cx = (hb.left + hb.right) / 2;
    const cy = (hb.top + hb.bottom) / 2;
    let top = 0;
    let left = 0;
    if (side === "bottom") { top = hb.bottom + GAP; left = cx - pw / 2; }
    if (side === "top") { top = hb.top - GAP - ph; left = cx - pw / 2; }
    if (side === "right") { left = hb.right + GAP; top = cy - ph / 2; }
    if (side === "left") { left = hb.left - GAP - pw; top = cy - ph / 2; }
    left = Math.min(Math.max(MARGIN, left), vw - pw - MARGIN);
    top = Math.min(Math.max(MARGIN, top), vh - ph - MARGIN);
    setPos({ top, left, side });
  }, [box, step, i]);

  const go = useCallback((d: 1 | -1) => {
    const n = i + d;
    if (n >= steps.length) onClose();
    else setI(Math.max(0, n));
  }, [i, steps.length, onClose]);

  // Gösterilecek adım kalmadıysa (hedeflerin hiçbiri sayfada yoksa) turu kapat.
  useEffect(() => {
    if (!steps.length) onClose();
  }, [steps.length, onClose]);

  const nudge = () => {
    if (reducedMotion()) return;
    popRef.current?.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(5px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }],
      { duration: 380, easing: "ease-out" },
    );
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
      else if (e.key === "Tab") {
        // Odak balonun içinde kalsın.
        const f = popRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]");
        if (!f?.length) return;
        const first = f[0]!;
        const lastEl = f[f.length - 1]!;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  useEffect(() => {
    primaryRef.current?.focus({ preventScroll: true });
  }, [i]);

  if (!step) return null;

  const hl: React.CSSProperties = box
    ? { top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }
    : { top: innerHeight / 2, left: innerWidth / 2, width: 0, height: 0 };

  return (
    <div ref={rootRef} className="tour-root" data-testid="tour">
      {/* Arkadaki sayfaya tıklanmasın; tıklanırsa balon hafifçe sallanır. */}
      <div className="fixed inset-0 z-[9998]" onClick={nudge} aria-hidden />
      <div className={`tour-highlight ${box ? "" : "is-center"}`} style={hl} aria-hidden />
      <div
        ref={popRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="tour-pop"
        data-testid="tour-pop"
      >
        <span className="tour-arrow" aria-hidden />
        <div key={i} className="tour-pop-inner">
          <div className="flex items-start justify-between gap-3">
            <h2 id="tour-title" className="text-base font-semibold leading-snug">{step.title}</h2>
            <button type="button" onClick={onClose} className="-mr-1 -mt-1 rounded-full p-1.5 text-muted transition-colors hover:text-fg" aria-label="Turu kapat" data-testid="tour-close">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <p id="tour-body" className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
          {last && def.id === "ana" && (
            <Link href="/sss" onClick={onClose} className="mt-3 inline-block text-sm underline">Sıkça sorulan sorular →</Link>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-label={`Adım ${i + 1} / ${steps.length}`} data-testid="tour-progress">
            {steps.map((_, k) => (
              <span key={k} className={`tour-dot ${k === i ? "is-active" : k < i ? "is-done" : ""}`} />
            ))}
            <span className="ml-1.5 text-xs tabular-nums text-muted">{i + 1}/{steps.length}</span>
          </div>
          <div className="flex items-center gap-2">
            {i > 0 && <button type="button" className="btn-outline px-3 py-1.5 text-sm" onClick={() => go(-1)} data-testid="tour-prev">Geri</button>}
            <button ref={primaryRef} type="button" className="btn-primary px-4 py-1.5 text-sm" onClick={() => go(1)} data-testid="tour-next">
              {last ? "Bitir" : "İleri"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
