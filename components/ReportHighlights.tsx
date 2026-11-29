// Karnenin en üstü: üç madde — iyi yaptığınız, en önemli eksik, bir sonraki provada deneyeceğiniz tek cümle —
// ve aynı senaryoyu hemen yeniden deneme düğmesi. Ayrıntılar (adımlar, ölçümler, transkript) bunun altında kalır.
import Link from "next/link";
import type { Evaluation, Metrics } from "@/lib/types";
import { highlightsOf } from "@/lib/report-highlights";

export function ReportHighlights({ evaluation, scenarioId, metrics }: { evaluation: Evaluation; scenarioId: string; metrics?: Pick<Metrics, "gaze"> }) {
  const h = highlightsOf(evaluation, metrics);
  if (!h.good && !h.gap && !h.tryLine) return null;
  return (
    <section className="card mt-6 p-6" data-testid="report-highlights">
      <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Bu provanın özeti</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {h.good && (
          <div className="rounded-2xl bg-emerald-50 p-4 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100" data-testid="hl-good">
            <p className="text-xs font-semibold uppercase tracking-wider">✓ İyi yaptığınız</p>
            <p className="mt-2 text-sm leading-relaxed">{h.good}</p>
          </div>
        )}
        {h.gap && (
          <div className="rounded-2xl bg-amber-50 p-4 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100" data-testid="hl-gap">
            <p className="text-xs font-semibold uppercase tracking-wider">↗ En önemli eksik · {h.gap.label}</p>
            <p className="mt-2 text-sm leading-relaxed">{h.gap.comment}</p>
          </div>
        )}
        {h.tryLine && (
          <div className="rounded-2xl bg-glass-strong p-4" data-testid="hl-try">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">→ Bir dahaki provada deneyin</p>
            <p className="mt-2 font-semibold leading-relaxed">“{h.tryLine.better}”</p>
            <p className="mt-1 text-xs text-muted">{h.tryLine.why}</p>
          </div>
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link href={`/case/${scenarioId}`} className="btn-coral px-5 py-2.5" data-testid="hl-retry">Bunu deneyerek tekrar prova et</Link>
        <span className="text-sm text-muted">Ayrıntılı adımlar, ölçümler ve transkript aşağıda.</span>
      </div>
    </section>
  );
}
