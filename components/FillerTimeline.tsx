import { mmssFromSec } from "@/lib/labels";

/** Dolgu kelimelerinin zaman çizelgesindeki yerleri. */
export function FillerTimeline({ at, durationSec, byWord }: { at: number[]; durationSec: number; byWord: Record<string, number> }) {
  const total = Math.max(durationSec, ...at, 1);
  return (
    <div className="card p-5" data-testid="filler-timeline">
      <h2 className="font-bold">Dolgu kelimeleri</h2>
      <div className="relative mt-4 h-8 rounded-lg bg-cream">
        {at.map((t, i) => (
          <span key={i} className="absolute top-1 h-6 w-1 rounded bg-coral" style={{ left: `${(t / total) * 100}%` }} title={mmssFromSec(t)} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>00:00</span>
        <span>{mmssFromSec(total)}</span>
      </div>
      <p className="mt-3 text-sm text-muted">
        {Object.entries(byWord).sort((a, b) => b[1] - a[1]).map(([w, n]) => `“${w}” ${n}`).join(" · ") || "Dolgu kelimesi yok."}
      </p>
    </div>
  );
}
