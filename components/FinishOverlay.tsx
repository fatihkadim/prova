"use client";

import { mmssFromSec } from "@/lib/labels";

export type FinishStep = "durdu" | "yazi" | "degerlendirme" | "kayit";

// [sürerken / bitince]
const LABEL: Record<FinishStep, [string, string]> = {
  durdu: ["Konuşma durduruluyor", "Konuşma durduruldu"],
  yazi: ["Ses yazıya dökülüyor", "Ses yazıya döküldü"],
  degerlendirme: ["Konuşma değerlendiriliyor", "Konuşma değerlendirildi"],
  kayit: ["Karne kaydediliyor", "Karne kaydedildi"],
};

/** "Bitir" sonrası tam ekran: karnenin hangi adımda olduğunu gösterir, boşa bekleniyormuş gibi durmasın. */
export function FinishOverlay({ steps, current, durationSec }: { steps: FinishStep[]; current: FinishStep; durationSec: number }) {
  const at = steps.indexOf(current);
  return (
    <div className="countdown-backdrop fixed inset-0 z-50 flex items-center justify-center p-6" role="status" aria-live="polite" data-testid="finish-overlay" data-step={current}>
      <div className="card w-full max-w-md p-8">
        <div className="flex items-center gap-4">
          <span className="relative flex h-12 w-12 shrink-0 items-center justify-center" aria-hidden>
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-line border-t-fg" />
            <span className="h-2 w-2 rounded-full bg-fg" />
          </span>
          <div>
            <h2 className="text-xl font-semibold">Karnen hazırlanıyor</h2>
            <p className="text-sm text-muted">Konuşma süresi {mmssFromSec(durationSec)} · birkaç saniye sürebilir</p>
          </div>
        </div>
        <ol className="mt-7 flex flex-col gap-3">
          {steps.map((s, i) => {
            const state = i < at ? "bitti" : i === at ? "suruyor" : "bekliyor";
            return (
              <li key={s} className={`flex items-center gap-3 text-sm transition-opacity duration-300 ${state === "bekliyor" ? "opacity-40" : ""}`} data-testid={`finish-step-${s}`} data-state={state}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${state === "bitti" ? "border-fg bg-fg text-bg" : "border-line"}`} aria-hidden>
                  {state === "bitti" ? (
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m5 12 5 5L20 7" />
                    </svg>
                  ) : state === "suruyor" ? (
                    <span className="h-2 w-2 animate-pulse rounded-full bg-fg" />
                  ) : null}
                </span>
                <span className={state === "suruyor" ? "font-semibold" : ""}>{LABEL[s][state === "bitti" ? 1 : 0]}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
