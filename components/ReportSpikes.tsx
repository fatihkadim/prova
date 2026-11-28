import type { SalesStep, SpikesStep, StepStatus, EvidenceItem } from "@/lib/types";
import { STATUS_DOT, STATUS_LABEL } from "@/lib/labels";
import { isUnsupported } from "@/lib/evidence";
import { EvidenceQuote } from "./EvidenceQuote";

/** SPIKES ve satış adımlarının ortak biçimi. */
interface Step { key: string; label: string; status: StepStatus; evidence: EvidenceItem[]; comment: string }

const SPIKES_LETTER: Record<SpikesStep["key"], string> = { S1: "S", P: "P", I: "I", K: "K", E: "E", S2: "S" };

/** Adım listesi: renkli yuvarlak (harf ya da sıra), durum, birebir alıntılar ve yorum. */
function ReportSteps({ title, steps, badge, testId, itemTestId }: {
  title: string;
  steps: Step[];
  badge: (s: Step, i: number) => string;
  testId: string;
  itemTestId: (s: Step) => string;
}) {
  return (
    <div className="card p-6" data-testid={testId}>
      <h2 className="font-bold">{title}</h2>
      <ul className="mt-2 divide-y divide-line">
        {steps.map((s, i) => {
          const unsupported = isUnsupported(s);
          return (
            <li key={s.key} className="flex gap-4 py-4" data-testid={itemTestId(s)} data-status={unsupported ? "kanitsiz" : s.status}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold text-white ${unsupported ? "bg-gray-400" : STATUS_DOT[s.status]}`}>
                {badge(s, i)}
              </span>
              <div className="flex flex-col gap-2">
                <p>
                  <span className="text-lg font-bold">{s.label}</span>
                  <span className="text-muted"> · {unsupported ? "kanıtsız (puan verilmedi)" : STATUS_LABEL[s.status]}</span>
                </p>
                {s.evidence.map((e, j) => <EvidenceQuote key={j} item={e} />)}
                {s.comment && <p className="text-sm text-muted">{s.comment}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ReportSpikes({ steps }: { steps: SpikesStep[] }) {
  return (
    <ReportSteps
      title="SPIKES adımları"
      steps={steps}
      badge={(s) => SPIKES_LETTER[s.key as SpikesStep["key"]]}
      testId="spikes-list"
      itemTestId={(s) => `spikes-${s.key}`}
    />
  );
}

export function ReportSales({ steps }: { steps: SalesStep[] }) {
  return (
    <ReportSteps
      title="Satış adımları"
      steps={steps}
      badge={(_, i) => String(i + 1)}
      testId="sales-list"
      itemTestId={(s) => `sales-${s.key}`}
    />
  );
}

/** "Kanıtsız puan yok" kuralına göre sayılan adımlar: yapıldı + doğrulanmış kanıt. */
export function countDoneSteps(steps: Step[]): number {
  return steps.filter((s) => s.status === "yapildi" && !isUnsupported(s)).length;
}
