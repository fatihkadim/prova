"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/kvkk", label: "KVKK Aydınlatma Metni" },
  { href: "/gizlilik", label: "Gizlilik Politikası" },
  { href: "/cerezler", label: "Çerez Politikası" },
  { href: "/sss", label: "Sıkça Sorulan Sorular" },
  { href: "/karneler", label: "Karnelerim ve verilerim" },
];

/** Prova ekranı dışındaki her sayfanın altında hukuki metinlere ve SSS'ye bağlantılar. */
export function SiteFooter() {
  // Prova ekranı tam yüksekliktedir; konuşma sırasında alt bilgi gösterilmez.
  if (usePathname()?.startsWith("/session/")) return null;
  return (
    <footer className="mx-auto box-content max-w-page px-6 pb-10 pt-6 text-xs text-muted print:hidden" data-testid="site-footer">
      <div className="flex flex-col gap-3 border-t border-line pt-6 md:flex-row md:items-center md:justify-between">
        <p>© {new Date().getFullYear()} Prova · Türkçe iletişim becerisi koçu</p>
        <nav aria-label="Alt bilgi" className="flex flex-wrap gap-x-5 gap-y-2">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="transition-colors hover:text-fg">{l.label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
