import type { Scenario } from "@/lib/types";
import { firstSpeaker } from "@/lib/labels";

/** Konuşmayı kimin başlatacağını gösteren belirgin kutu (vaka sayfası ve konuşma ekranı). */
export function FirstSpeaker({ scenario, className = "" }: { scenario: Scenario; className?: string }) {
  const f = firstSpeaker(scenario);
  return (
    <div className={`flex items-center gap-4 rounded-2xl border border-fg/15 bg-glass-strong px-5 py-4 ${className}`} data-testid="first-speaker" data-who={f.who}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-fg text-bg" aria-hidden>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {f.who === "user" ? (
            <>
              <rect x="9" y="2" width="6" height="12" rx="3" />
              <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4" />
            </>
          ) : (
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          )}
        </svg>
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Konuşmayı kim başlatır?</p>
        <p className="mt-0.5 text-lg font-semibold">{f.title}</p>
        <p className="text-sm text-muted">{f.detail}</p>
      </div>
    </div>
  );
}
