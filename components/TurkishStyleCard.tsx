// Karnede "Türkçe iletişim" kartı: plaza dili (İngilizce iş kelimeleri → Türkçe karşılığı) ve hitap (siz/sen, Hanım/Bey).
import type { Metrics } from "@/lib/types";
import { addressVerdict } from "@/lib/metrics/address";
import { COURTESY_LABEL, type CourtesyKind } from "@/lib/metrics/courtesy";

const VERDICT: Record<ReturnType<typeof addressVerdict>, { text: string; tone: string }> = {
  "tutarli-siz": { text: "Baştan sona \"siz\" dediniz", tone: "text-emerald-800 bg-emerald-50" },
  karisik: { text: "\"Siz\" ile \"sen\" arasında gidip geldiniz", tone: "text-amber-900 bg-amber-50" },
  sen: { text: "Karşınızdakine \"sen\" dediniz", tone: "text-red-900 bg-red-50" },
  belirsiz: { text: "Doğrudan hitap az; tutarlılık ölçülemedi", tone: "text-muted bg-glass-strong" },
};

const KIND_LABEL: Record<NonNullable<Metrics["address"]>["issues"][number]["kind"], string> = {
  sen: "\"sen\" hitabı",
  samimi: "fazla samimi",
  "yalin-ad": "yalın ad",
  soyad: "soyadla Hanım/Bey",
  "bay-bayan": "Bay/Bayan",
};

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

export function TurkishStyleCard({ plaza, address, courtesy }: { plaza?: Metrics["plaza"]; address?: Metrics["address"]; courtesy?: Metrics["courtesy"] }) {
  if (!plaza && !address && !courtesy) return null; // eski karneler: bu ölçüm yoktu
  // Aynı terim bir kez listelenir; kaç kez geçtiği yanında yazar.
  const byTerm = new Map<string, { alternative: string; count: number; first: { at: number; sentence: string } }>();
  for (const p of plaza ?? []) {
    const cur = byTerm.get(p.term);
    if (cur) cur.count++;
    else byTerm.set(p.term, { alternative: p.alternative, count: 1, first: { at: p.at, sentence: p.sentence } });
  }
  const verdict = address ? VERDICT[addressVerdict(address)] : null;

  return (
    <div className="card p-5" data-testid="turkish-style">
      <h2 className="font-bold">Türkçe iletişim</h2>

      <div className="mt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-semibold">Plaza dili</h3>
          <span className="text-sm text-muted" data-testid="plaza-count">{plaza?.length ?? 0} kez</span>
        </div>
        {byTerm.size === 0 ? (
          <p className="mt-1 text-sm text-muted">İngilizce iş kelimesi kullanmadınız. 👏</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2 text-sm" data-testid="plaza-list">
            {[...byTerm].map(([term, v]) => (
              <li key={term}>
                <span className="font-semibold">{term}</span>
                {v.count > 1 && <span className="text-muted"> ×{v.count}</span>} → <span className="font-semibold text-emerald-800">{v.alternative}</span>
                <p className="mt-0.5 text-xs text-muted">{fmt(v.first.at)} · “{v.first.sentence}”</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {address && verdict && (
        <div className="mt-4 border-t border-glass-border pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold">Hitap</h3>
            <span className="text-xs text-muted" data-testid="address-counts">siz {address.siz} · sen {address.sen}{address.honorific > 0 ? ` · Hanım/Bey ${address.honorific}` : ""}</span>
          </div>
          <p className={`mt-2 inline-block rounded-full px-3 py-1 text-sm font-semibold ${verdict.tone}`} data-testid="address-verdict">{verdict.text}</p>
          {address.issues.length > 0 && (
            <ul className="mt-2 flex flex-col gap-2 text-sm" data-testid="address-issues">
              {address.issues.slice(0, 6).map((i, n) => (
                <li key={n}>
                  <span className="font-semibold">{KIND_LABEL[i.kind]}</span> · {i.tip}
                  <p className="mt-0.5 text-xs text-muted">{fmt(i.at)} · “{i.sentence}”</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {courtesy && (
        <div className="mt-4 border-t border-glass-border pt-4" data-testid="courtesy">
          <h3 className="text-sm font-semibold">Nezaket kalıpları</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(Object.keys(COURTESY_LABEL) as CourtesyKind[]).map((k) => {
              const hit = courtesy.found.find((f) => f.kind === k);
              return (
                <span key={k} className={`chip text-xs ${hit ? "" : "text-muted opacity-60"}`} data-testid={`courtesy-${k}`} data-found={!!hit} title={hit ? `“${hit.sentence}”` : undefined}>
                  {hit ? "✓" : "–"} {COURTESY_LABEL[k]}{hit ? ` · “${hit.phrase}”` : ""}
                </span>
              );
            })}
          </div>
          {courtesy.tips.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1.5 text-sm" data-testid="courtesy-tips">
              {courtesy.tips.slice(0, 3).map((t, i) => <li key={i}>→ {t}</li>)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
