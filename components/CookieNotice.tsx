"use client";
// Çerez bilgilendirmesi: yalnızca zorunlu çerez ve tercih kayıtları kullanıldığı için rıza istemez, bilgi verir.
// Kurum Rehberine uygun olarak sayfayı kilitlemez (çerez duvarı değildir); kapatılınca sürümüyle hatırlanır.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { COOKIE_NOTICE_KEY, COOKIE_NOTICE_VERSION } from "@/lib/legal/cookies";
import { useSeen } from "@/lib/seen-store";

export function CookieNotice() {
  const [seen, markSeen] = useSeen(COOKIE_NOTICE_KEY, COOKIE_NOTICE_VERSION);
  const inSession = usePathname()?.startsWith("/session/") ?? false;

  // Konuşma sırasında kontrollerin üstüne binmesin; rıza ekranında ve diğer sayfalarda gösterilir.
  if (seen || inSession) return null;

  return (
    <aside
      className="cookie-notice glass fixed bottom-4 left-4 z-50 max-w-sm rounded-3xl p-5 text-sm shadow-2xl print:hidden"
      role="region"
      aria-label="Çerez bilgilendirmesi"
      data-testid="cookie-notice"
    >
      <p className="font-semibold">Yalnızca gerekli çerezler 🍪</p>
      <p className="mt-1.5 text-muted">
        Prova, çalışması için gereken çerezleri ve tema gibi tercihlerinizi hatırlayan kayıtları kullanır. Reklam, analiz ya da izleme çerezi yoktur.
      </p>
      <div className="mt-4 flex items-center gap-2">
        <button type="button" className="btn-primary px-4 py-1.5 text-sm" onClick={markSeen} data-testid="cookie-notice-ok">Anladım</button>
        <Link href="/cerezler" className="btn-outline px-4 py-1.5 text-sm" onClick={markSeen}>Ayrıntılar</Link>
      </div>
    </aside>
  );
}
