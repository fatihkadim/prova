import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";
import { RoleChip } from "./RoleChip";
import { TourLauncher } from "./Tour";

export function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-40 px-4 pt-4 md:px-8">
      {/* Telefonda iki satır: üstte logo ve gezinme, altta sayfanın kendi düğmeleri (süre, Bitir…). */}
      <header className="glass mx-auto flex max-w-page flex-wrap items-center gap-2 rounded-3xl py-2 pl-5 pr-2 sm:flex-nowrap sm:rounded-full sm:pl-6">
        <Link href="/" className="group mr-auto flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-fg">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fg opacity-30" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-fg transition-transform duration-500 group-hover:scale-125" />
          </span>
          Prova
        </Link>
        {children && (
          <div className="order-last flex w-full flex-wrap items-center justify-end gap-2 sm:order-none sm:w-auto">{children}</div>
        )}
        <div className="flex items-center justify-end gap-2">
          <Link href="/senaryo-olustur#senaryolarim" className="btn-outline hidden sm:inline-flex" data-testid="nav-my-scenarios">Senaryolarım</Link>
          <Link href="/antrenor" className="btn-outline hidden sm:inline-flex" data-testid="nav-trainer">Antrenör</Link>
          <Link href="/karneler" className="btn-outline" data-testid="nav-reports">Karnelerim</Link>
          <span className="hidden sm:contents"><RoleChip /></span>
          <TourLauncher />
          <ThemeToggle />
        </div>
      </header>
    </div>
  );
}
