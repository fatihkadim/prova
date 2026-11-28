// Hukuki metinlerin sunucuda çizilen yapı taşları (istemci kodu yok).

/** Tek bölüm kartı; numara içindekilerle aynı. */
export function LegalSectionCard({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="legal-section card scroll-mt-28 p-6 md:p-8" data-testid="legal-section">
      <h2 className="text-xl font-semibold tracking-tight"><span className="mr-2 tabular-nums text-muted">{n}.</span>{title}</h2>
      <div className="mt-4 flex flex-col gap-3 text-fg/90">{children}</div>
    </section>
  );
}

/** Doldurulmamış yer tutucuyu vurgular ("[…]" biçimindeki değerler). */
export function Fill({ value }: { value: string }) {
  const ph = value.startsWith("[") && value.endsWith("]");
  return ph ? <mark className="rounded bg-amber-300/80 px-1 text-black" data-testid="legal-placeholder">{value}</mark> : <>{value}</>;
}

export function LegalTable({ head, rows, testId }: { head: string[]; rows: React.ReactNode[][]; testId?: string }) {
  return (
    <div className="-mx-2 overflow-x-auto px-2">
      <table className="legal-table w-full min-w-[36rem] border-collapse text-left text-sm" data-testid={testId}>
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col" className="border-b border-line px-3 py-2 font-semibold text-muted">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="align-top">
              {r.map((c, j) => <td key={j} className="border-b border-line/60 px-3 py-2.5">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-line px-4 py-3 text-sm text-muted">{children}</p>;
}
