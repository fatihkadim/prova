import type { Evaluation } from "@/lib/types";
import { STATUS_DOT, STATUS_LABEL } from "@/lib/labels";
import { isUnsupported } from "@/lib/evidence";
import { EvidenceQuote } from "./EvidenceQuote";

const STAR_LABEL = { S: "Durum", T: "Görev", A: "Eylem", R: "Sonuç" } as const;

export function ReportStage({ evaluation }: { evaluation: Evaluation }) {
  const st = evaluation.structure;
  return (
    <div className="card p-6" data-testid="stage-report">
      {st && (
        <>
          <h2 className="font-bold">Yapı</h2>
          <ul className="mt-3 grid grid-cols-3 gap-3 text-center">
            {(["intro", "body", "conclusion"] as const).map((k) => (
              <li key={k} className="rounded-xl bg-cream p-3">
                <span className={`mx-auto mb-2 block h-3 w-3 rounded-full ${STATUS_DOT[st[k]]}`} />
                <p className="font-semibold">{k === "intro" ? "Giriş" : k === "body" ? "Gelişme" : "Sonuç"}</p>
                <p className="text-sm text-muted">{STATUS_LABEL[st[k]]}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">{st.answeredQuestion ? "✓ Soruya cevap verildi." : "✗ Soru tam cevaplanmadı."} {st.comment}</p>
        </>
      )}
      {evaluation.star && (
        <>
          <h2 className="mt-6 font-bold">STAR</h2>
          <ul className="mt-2 divide-y divide-line">
            {evaluation.star.map((s) => {
              const unsupported = isUnsupported(s);
              return (
                <li key={s.key} className="flex gap-4 py-3" data-testid={`star-${s.key}`}>
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold text-white ${unsupported ? "bg-gray-400" : STATUS_DOT[s.present]}`}>{s.key}</span>
                  <div className="flex flex-col gap-1">
                    <p><span className="font-bold">{STAR_LABEL[s.key]}</span><span className="text-muted"> · {unsupported ? "kanıtsız" : STATUS_LABEL[s.present]}</span></p>
                    {s.evidence.map((e, i) => <EvidenceQuote key={i} item={e} />)}
                    {s.comment && <p className="text-sm text-muted">{s.comment}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
