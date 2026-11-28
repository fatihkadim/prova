import type { SpikesStep } from "@/lib/types";
import { STATUS_DOT, STATUS_LABEL } from "@/lib/labels";
import { isUnsupported } from "@/lib/evidence";
import { EvidenceQuote } from "./EvidenceQuote";

const LETTER: Record<SpikesStep["key"], string> = { S1: "S", P: "P", I: "I", K: "K", E: "E", S2: "S" };

export function ReportSpikes({ steps }: { steps: SpikesStep[] }) {
  return (
    <div className="card p-6" data-testid="spikes-list">
      <h2 className="font-bold">SPIKES adımları</h2>
      <ul className="mt-2 divide-y divide-line">
        {steps.map((s) => {
          const unsupported = isUnsupported(s);
          return (
            <li key={s.key} className="flex gap-4 py-4" data-testid={`spikes-${s.key}`} data-status={unsupported ? "kanitsiz" : s.status}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold text-white ${unsupported ? "bg-gray-400" : STATUS_DOT[s.status]}`}>
                {LETTER[s.key]}
              </span>
              <div className="flex flex-col gap-2">
                <p>
                  <span className="text-lg font-bold">{s.label}</span>
                  <span className="text-muted"> · {unsupported ? "kanıtsız (puan verilmedi)" : STATUS_LABEL[s.status]}</span>
                </p>
                {s.evidence.map((e, i) => <EvidenceQuote key={i} item={e} />)}
                {s.comment && <p className="text-sm text-muted">{s.comment}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** "Kanıtsız puan yok" kuralına göre sayılan adımlar: yapıldı + doğrulanmış kanıt. */
export function countDoneSteps(steps: SpikesStep[]): number {
  return steps.filter((s) => s.status === "yapildi" && !isUnsupported(s)).length;
}
