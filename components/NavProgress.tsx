"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { NAV_START_EVENT } from "@/lib/nav-progress";

/** Bu süreden uzun süren geçişte ortada "Sayfa açılıyor…" da görünür (kısa geçişte göz kırpmasın). */
const NOTICE_AFTER_MS = 500;
/** Bir şey ters giderse (ör. gezinme iptal) gösterge sonsuza kadar asılı kalmasın. */
const GIVE_UP_MS = 20_000;

/**
 * Sayfa geçişi göstergesi. Bağlantıya ya da gezinen bir düğmeye basılınca üstte hemen ince bir çubuk
 * başlar; geçiş yarım saniyeyi aşarsa ortada "Sayfa açılıyor…" çıkar. Yeni adres açılınca kaybolur.
 * Neden: geliştirme sunucusu bir sayfayı ilk açılışta derlerken birkaç saniye hiçbir şey olmuyor,
 * site donmuş gibi görünüyordu.
 */
export function NavProgress() {
  const search = useSearchParams().toString();
  const here = usePathname() + (search ? `?${search}` : "");
  // Gösterge hangi adresten başladı: adres değişince (yeni sayfa açıldı) kendiliğinden gizlenir
  const [state, setState] = useState<{ phase: "idle" | "bar" | "notice"; from: string }>({ phase: "idle", from: "" });
  const phase = state.from === here ? state.phase : "idle";
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  useEffect(() => {
    const setPhase = (p: "idle" | "bar" | "notice") => setState((s) => ({ ...s, phase: p }));
    const start = () => {
      clear();
      setState({ phase: "bar", from: location.pathname + location.search });
      timers.current.push(
        window.setTimeout(() => setPhase("notice"), NOTICE_AFTER_MS),
        window.setTimeout(() => setPhase("idle"), GIVE_UP_MS),
      );
    };

    // Sayfa içi bağlantılar (<Link> dahil): yalnız aynı sekmede başka bir adrese gidenler.
    // Yakalama aşamasında dinlenir: <Link> kendi preventDefault'unu çağırdığı için sonradan
    // "iptal edilmiş" görünür. Gezinmeyen bağlantılar (ör. mod sekmeleri) data-no-progress taşır.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.hasAttribute("data-no-progress")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // aynı sayfa / #çapa
      start();
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener(NAV_START_EVENT, start);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(NAV_START_EVENT, start);
      clear();
    };
  }, []);

  if (phase === "idle") return null;
  return (
    <>
      <div className="nav-progress" aria-hidden data-testid="nav-progress" />
      {phase === "notice" && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex justify-center" role="status" aria-live="polite" data-testid="nav-notice">
          <span className="glass nav-notice flex items-center gap-2 rounded-full px-4 py-2 text-sm text-fg">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-fg" aria-hidden />
            Sayfa açılıyor…
          </span>
        </div>
      )}
    </>
  );
}
