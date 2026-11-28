"use client";
// Kişisel antrenör planı: önce kurala dayalı plan görünür, ajan planı gelince yumuşakça yerini alır.
import Link from "next/link";
import { useEffect, useState } from "react";
import type { TrainerPlan } from "@/lib/agents/trainer-core";

type Status = "bekliyor" | "hazir" | "kural";

export function TrainerPlanView({ initial, canAsk, nextTitle }: { initial: TrainerPlan; canAsk: boolean; nextTitle: Record<string, string> }) {
  const [plan, setPlan] = useState(initial);
  const [status, setStatus] = useState<Status>(canAsk ? "bekliyor" : "kural");

  useEffect(() => {
    if (!canAsk) return;
    const ctrl = new AbortController();
    fetch("/api/antrenor", { method: "POST", signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { plan: TrainerPlan }) => {
        setPlan(d.plan);
        setStatus(d.plan.source === "ajan" ? "hazir" : "kural");
      })
      .catch((e: unknown) => {
        if ((e as Error)?.name !== "AbortError") setStatus("kural");
      });
    return () => ctrl.abort();
  }, [canAsk]);

  return (
    <section className="card p-6 md:p-8" data-testid="trainer-plan" data-source={plan.source} aria-busy={status === "bekliyor"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">Çalışma planınız</h2>
        <span className="chip text-muted" data-testid="trainer-source">
          {status === "bekliyor" ? (
            <>
              <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fg opacity-40" /><span className="relative inline-flex h-2 w-2 rounded-full bg-fg" /></span>
              Antrenör planınızı hazırlıyor…
            </>
          ) : status === "hazir" ? "Yapay zekâ antrenörü" : "Karnelerinizden otomatik"}
        </span>
      </div>

      {/* key: plan değişince giriş animasyonu yeniden oynar */}
      <div key={`${plan.source}-${plan.headline}`}>
        <p className="reveal mt-5 text-lg leading-relaxed md:text-xl" style={{ "--i": 0 } as React.CSSProperties} data-testid="trainer-headline">{plan.headline}</p>

        {status === "bekliyor" && plan.focus.length === 0 && (
          <div className="mt-6 grid gap-3 md:grid-cols-3" aria-hidden>
            {[0, 1, 2].map((i) => <div key={i} className="shimmer h-28" />)}
          </div>
        )}

        {plan.focus.length > 0 && (
          <ol className="mt-6 grid gap-3 md:grid-cols-3" data-testid="trainer-focus">
            {plan.focus.map((f, i) => (
              <li key={i} className="reveal glass flex flex-col rounded-2xl p-5" style={{ "--i": i + 1 } as React.CSSProperties}>
                <span className="flex items-center gap-2 text-sm text-muted">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-fg text-xs font-bold text-bg">{i + 1}</span>
                  Odak
                </span>
                <h3 className="mt-3 font-semibold">{f.title}</h3>
                {f.why && <p className="mt-1 text-sm text-muted">{f.why}</p>}
                <p className="mt-auto border-l-2 border-fg/30 pt-3 pl-3 text-sm leading-relaxed">
                  <span className="font-semibold">Bir sonraki provada: </span>{f.drill}
                </p>
              </li>
            ))}
          </ol>
        )}

        {plan.encouragement && (
          <p className="reveal mt-6 text-muted" style={{ "--i": 4 } as React.CSSProperties}>{plan.encouragement}</p>
        )}

        {plan.nextScenarioId && (
          <div className="reveal mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line p-5" style={{ "--i": 5 } as React.CSSProperties}>
            <div className="min-w-0">
              <p className="text-sm text-muted">Önerilen sıradaki prova</p>
              <p className="mt-0.5 font-semibold" data-testid="trainer-next">{nextTitle[plan.nextScenarioId] ?? plan.nextScenarioId}</p>
              {plan.nextReason && <p className="mt-0.5 text-sm text-muted">{plan.nextReason}</p>}
            </div>
            <Link href={`/case/${plan.nextScenarioId}`} className="btn-primary" data-testid="trainer-start">Bu provaya başla</Link>
          </div>
        )}
      </div>
    </section>
  );
}
