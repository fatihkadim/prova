"use client";
// Canlı koçun fısıltısı: konuşmayı bölmeden ekranda beliren, birkaç saniye sonra kendiliğinden kaybolan ipucu.
import type { CoachHint } from "@/lib/types";

const ICON: Record<CoachHint["tone"], string> = { ipucu: "💡", uyari: "⚠️", tebrik: "👏" };

export function CoachToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="chip cursor-pointer select-none"
      title="Açıkken, karakter cevap verdikten sonra ekranda kısa bir ipucu belirir. Ses çıkarmaz, konuşmayı bekletmez."
      data-testid="coach-toggle"
      data-no-progress
    >
      <span className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors duration-300 ${on ? "bg-fg" : "bg-fg/20"}`} aria-hidden>
        <span className={`inline-block h-3 w-3 rounded-full bg-bg transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${on ? "translate-x-3.5" : "translate-x-0.5"}`} />
      </span>
      Canlı koç: {on ? "Açık" : "Kapalı"}
    </button>
  );
}

export function CoachWhisper({ hint }: { hint: CoachHint | null }) {
  return (
    <div aria-live="polite" className="min-h-0">
      {hint && (
        <div key={hint.hint} className="coach-whisper glass flex items-start gap-3 rounded-2xl px-4 py-3 text-sm" data-testid="coach-hint" data-kind={hint.kind} data-source={hint.source}>
          <span aria-hidden className="text-base leading-5">{ICON[hint.tone]}</span>
          <span>
            <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Koç</span>
            {hint.hint}
          </span>
        </div>
      )}
    </div>
  );
}
