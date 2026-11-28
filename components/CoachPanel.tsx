"use client";
// Canlı koç paneli (koç açıkken): çerçeve adımlarının ilerlemesi, sıradaki hamle + örnek cümle, konuşurken anlık uyarı.
import type { CoachHint, CoachProgress, Framework } from "@/lib/types";
import { COACH_STEPS, type LiveNudge } from "@/lib/agents/coach-live";

const ICON: Record<CoachHint["tone"], string> = { ipucu: "💡", uyari: "⚠️", tebrik: "👏" };

export function CoachPanel({ framework, hint, progress, nudge }: {
  framework: Framework; hint: CoachHint | null; progress: CoachProgress | null; nudge: LiveNudge | null;
}) {
  const steps = COACH_STEPS[framework];
  const done = new Set(progress?.done ?? []);
  return (
    <div className="flex flex-col gap-2" aria-live="polite" data-testid="coach-panel">
      <ol className="flex flex-wrap gap-1.5" data-testid="coach-steps" aria-label="Adımlar">
        {steps.map((s) => {
          const isDone = done.has(s.key);
          const isNext = progress?.next === s.key;
          return (
            <li
              key={s.key}
              data-step={s.key}
              data-state={isDone ? "done" : isNext ? "next" : "todo"}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                isDone ? "border-emerald-300 bg-emerald-50 text-emerald-800" : isNext ? "border-fg bg-fg text-bg" : "border-glass-border text-muted"
              }`}
            >
              {isDone ? "✓ " : isNext ? "→ " : ""}{s.label}
            </li>
          );
        })}
      </ol>
      {nudge && (
        <div key={nudge.text} className="coach-whisper flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950" data-testid="coach-nudge" data-kind={nudge.kind}>
          <span className="rounded-full bg-amber-200 px-1.5 text-[10px] font-bold uppercase tracking-wider">Şimdi</span>
          <span>{nudge.text}</span>
        </div>
      )}
      {hint && (
        <div key={hint.hint} className="coach-whisper glass flex items-start gap-3 rounded-2xl px-4 py-3 text-sm" data-testid="coach-hint" data-kind={hint.kind} data-source={hint.source}>
          <span aria-hidden className="text-base leading-5">{ICON[hint.tone]}</span>
          <span>
            <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Sıradaki hamle</span>
            {hint.hint}
            {hint.example && <span className="mt-1 block italic text-muted" data-testid="coach-example">Örn: “{hint.example}”</span>}
          </span>
        </div>
      )}
    </div>
  );
}
