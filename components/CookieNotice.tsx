"use client";
// Çerez bilgilendirmesi: yalnızca zorunlu çerez ve tercih kayıtları kullanıldığı için rıza istemez, bilgi verir.
// Kurum Rehberine uygun olarak sayfayı kilitlemez (çerez duvarı değildir); kapatılınca sürümüyle hatırlanır.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { COOKIE_NOTICE_KEY, COOKIE_NOTICE_VERSION } from "@/lib/legal/cookies";
import { useEffect } from "react";
import { useSeen } from "@/lib/seen-store";

export function CookieNotice() {
  const [seen, markSeen] = useSeen(COOKIE_NOTICE_KEY, COOKIE_NOTICE_VERSION);
  const inSession = usePathname()?.startsWith("/session/") ?? false;

  const visible = !seen && !inSession;
  // Şerit görünürken sayfanın altına yapışık öğeler (vaka sayfasındaki "Başla") şeridin üstüne çıkar.
  useEffect(() => {
    const el = document.documentElement;
    if (visible) el.dataset.cookieBar = "1";
    else delete el.dataset.cookieBar;
    return () => {
      delete el.dataset.cookieBar;
    };
  }, [visible]);

  // Konuşma sırasında kontrollerin üstüne binmesin; rıza ekranında ve diğer sayfalarda gösterilir.
  if (!visible) return null;

  return (
    <aside
      className="cookie-notice glass fixed inset-x-0 bottom-0 z-50 border-t border-glass-border px-4 py-2 text-sm print:hidden"
      role="region"
      aria-label="Çerez bilgilendirmesi"
      data-testid="cookie-notice"
    >
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <p className="text-muted">
          <span className="font-semibold text-fg">Yalnızca gerekli çerezler 🍪</span> Reklam, analiz ya da izleme çerezi yoktur.
        </p>
        <div className="flex items-center gap-2">
          <Link href="/cerezler" className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline" onClick={markSeen}>Ayrıntılar</Link>
          <button type="button" className="btn-primary px-3 py-1 text-sm" onClick={markSeen} data-testid="cookie-notice-ok">Anladım</button>
        </div>
      </div>
    </aside>
  );
}
