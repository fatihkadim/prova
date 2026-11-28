import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";
import { RoleChip } from "./RoleChip";
import { TourLauncher } from "./Tour";

export function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-40 px-4 pt-4 md:px-8">
      <header className="glass mx-auto flex max-w-page items-center justify-between rounded-full py-2 pl-6 pr-2">
        <Link href="/" className="group flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-fg">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fg opacity-30" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-fg transition-transform duration-500 group-hover:scale-125" />
          </span>
          Prova
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {children}
          <Link href="/senaryo-olustur#senaryolarim" className="btn-outline hidden sm:inline-flex" data-testid="nav-my-scenarios">Senaryolarım</Link>
          <Link href="/antrenor" className="btn-outline hidden sm:inline-flex" data-testid="nav-trainer">Antrenör</Link>
          <Link href="/karneler" className="btn-outline" data-testid="nav-reports">Karnelerim</Link>
          <RoleChip />
          <TourLauncher />
          <ThemeToggle />
        </div>
      </header>
    </div>
  );
}
