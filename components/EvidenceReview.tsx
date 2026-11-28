import type { EvaluationReview, ReviewCorrection } from "@/lib/types";
import { SALES_LABELS, SPIKES_LABELS } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/labels";

function stepLabel(c: ReviewCorrection): string {
  if (c.section === "spikes") return SPIKES_LABELS[c.key as keyof typeof SPIKES_LABELS] ?? c.key;
  if (c.section === "sales") return SALES_LABELS[c.key as keyof typeof SALES_LABELS] ?? c.key;
  return `STAR · ${c.key}`;
}

/** Kanıt denetçisinin sonucu: karne transkriptle karşılaştırıldı mı, ne düzeltildi? */
export function EvidenceReview({ review }: { review: EvaluationReview }) {
  const n = review.corrections.length;
  return (
    <section className="card p-5" data-testid="evidence-review" data-verified={review.verified ? "1" : "0"}>
      <div className="flex items-center gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${review.verified ? "bg-fg text-bg" : "glass text-muted"}`} aria-hidden>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
            {review.verified && <path d="m9 12 2 2 4-4" />}
          </svg>
        </span>
        <div>
          <h2 className="font-bold">Kanıt denetimi</h2>
          <p className="text-sm text-muted">
            {!review.verified
              ? "Bu karne ikinci bir denetimden geçirilemedi; alıntılar yine de transkriptte otomatik olarak arandı."
              : n === 0
                ? "İkinci bir yapay zekâ karneyi transkriptle karşılaştırdı; düzeltme gerekmedi."
                : `İkinci bir yapay zekâ karneyi transkriptle karşılaştırdı ve ${n} adımı düzeltti${review.revised ? " (karne denetçi notuyla yeniden yazıldı)" : ""}.`}
          </p>
        </div>
      </div>
      {n > 0 && (
        <ul className="mt-4 flex flex-col gap-2 text-sm" data-testid="review-corrections">
          {review.corrections.map((c, i) => (
            <li key={i} className="rounded-xl border border-line px-3 py-2">
              <span className="font-semibold">{stepLabel(c)}</span>
              <span className="text-muted"> · {STATUS_LABEL[c.from]} → </span>
              <span className="font-semibold">{STATUS_LABEL[c.to]}</span>
              <span className="mt-0.5 block text-muted">{c.reason}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
