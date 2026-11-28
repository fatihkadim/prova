"use client";
// SSS: arama (Türkçe karakter duyarsız), kategori sekmeleri (kayan gösterge), yumuşak açılan akordeon, #bağlantı ile doğrudan soru.
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FAQ, FAQ_CATEGORIES, fold, type FaqCategory, type FaqItem } from "@/lib/faq";

/** Metindeki eşleşmeleri vurgular (katlanmış metin üzerinde bulunur, özgün harflerle gösterilir). */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = fold(query.trim());
  if (q.length < 2) return <>{text}</>;
  const folded = fold(text);
  // fold() harf sayısını değiştirmez (NFD ile ayrılan işaretler silinir), yine de güvenli olsun diye uzunluk denetlenir.
  if (folded.length !== text.length) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (let i = folded.indexOf(q); i !== -1; i = folded.indexOf(q, i + q.length)) {
    if (i > at) parts.push(text.slice(at, i));
    parts.push(<mark key={i} className="rounded bg-fg/15 px-0.5 text-fg">{text.slice(i, i + q.length)}</mark>);
    at = i + q.length;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

type Filter = FaqCategory | "hepsi";

export function FaqBrowser() {
  const [filter, setFilter] = useState<Filter>("hepsi");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  const list = useMemo(() => {
    const q = fold(query.trim());
    return FAQ.filter((f) => (filter === "hepsi" || f.category === filter) && (!q || fold(`${f.q} ${f.a}`).includes(q)));
  }, [filter, query]);

  // #soru-kimligi ile gelinirse o soruyu aç ve göster.
  useEffect(() => {
    const openFromHash = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!FAQ.some((f) => f.id === id)) return;
      setFilter("hepsi");
      setQuery("");
      setOpen(id);
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "center", behavior: "smooth" }), 60);
    };
    const first = requestAnimationFrame(openFromHash);
    window.addEventListener("hashchange", openFromHash);
    return () => {
      cancelAnimationFrame(first);
      window.removeEventListener("hashchange", openFromHash);
    };
  }, []);

  // Seçili sekmenin altındaki gösterge kayarak gelir.
  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const ind = indicatorRef.current;
    const active = tabs?.querySelector<HTMLElement>(`[data-filter="${filter}"]`);
    if (!tabs || !ind || !active) return;
    ind.style.transform = `translateX(${active.offsetLeft}px)`;
    ind.style.width = `${active.offsetWidth}px`;
  }, [filter]);

  const count = (c: Filter) => (c === "hepsi" ? FAQ.length : FAQ.filter((f) => f.category === c).length);
  const filters: { id: Filter; label: string }[] = [{ id: "hepsi", label: "Hepsi" }, ...FAQ_CATEGORIES];

  return (
    <div className="mt-10 flex flex-col gap-6">
      <div className="reveal relative" style={{ "--i": 3 } as React.CSSProperties}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-muted" aria-hidden>
          <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Soru ara: karne, kamera, silme…"
          aria-label="Sorularda ara"
          className="glass w-full rounded-full py-3.5 pl-12 pr-5 text-base outline-none transition-shadow focus:shadow-[0_0_0_2px_var(--fg)]"
          data-testid="faq-search"
        />
      </div>

      <div className="reveal -mx-2 overflow-x-auto px-2 pb-1" style={{ "--i": 4 } as React.CSSProperties}>
        <div ref={tabsRef} role="tablist" aria-label="Kategoriler" className="glass relative inline-flex gap-1 rounded-full p-1">
          <span ref={indicatorRef} className="faq-indicator absolute left-0 top-1 bottom-1 rounded-full bg-fg" aria-hidden />
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              data-filter={f.id}
              onClick={() => setFilter(f.id)}
              className={`relative z-10 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors duration-300 ${filter === f.id ? "text-bg" : "text-muted hover:text-fg"}`}
              data-testid={`faq-filter-${f.id}`}
            >
              {f.label} <span className="tabular-nums opacity-60">{count(f.id)}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="text-sm text-muted" aria-live="polite" data-testid="faq-count">
        {list.length === FAQ.length ? `${FAQ.length} soru` : `${list.length} / ${FAQ.length} soru gösteriliyor`}
      </p>

      {/* key: filtre ya da arama değişince liste kısa bir girişle yeniden gelir */}
      <ul key={`${filter}|${fold(query.trim())}`} className="flex flex-col gap-3" data-testid="faq-list">
        {list.map((f, i) => (
          <FaqRow key={f.id} item={f} index={i} query={query} open={open === f.id} onToggle={() => setOpen((o) => (o === f.id ? null : f.id))} />
        ))}
      </ul>

      {list.length === 0 && (
        <div className="swap-in card p-8 text-center" data-testid="faq-empty">
          <p className="text-lg font-semibold">Bu aramayla eşleşen soru yok</p>
          <p className="mt-2 text-sm text-muted">Başka bir kelime deneyin ya da bütün sorulara dönün.</p>
          <button type="button" className="btn-outline mt-5" onClick={() => { setQuery(""); setFilter("hepsi"); }}>Bütün sorular</button>
        </div>
      )}
    </div>
  );
}

function FaqRow({ item, index, query, open, onToggle }: { item: FaqItem; index: number; query: string; open: boolean; onToggle: () => void }) {
  const cat = FAQ_CATEGORIES.find((c) => c.id === item.category)?.label;
  return (
    <li id={item.id} className={`faq-row swap-in card scroll-mt-28 overflow-hidden ${open ? "is-open" : ""}`} style={{ "--i": index } as React.CSSProperties} data-testid="faq-item">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${item.id}-cevap`}
          className="flex w-full items-center gap-4 p-5 text-left md:p-6"
          data-testid="faq-question"
        >
          <span className="flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{cat}</span>
            <span className="mt-1 block text-base font-semibold leading-snug md:text-lg"><Highlight text={item.q} query={query} /></span>
          </span>
          <span className="faq-plus glass flex h-9 w-9 shrink-0 items-center justify-center rounded-full" aria-hidden>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14" className="faq-plus-v" /><path d="M5 12h14" /></svg>
          </span>
        </button>
      </h2>
      <div id={`${item.id}-cevap`} role="region" aria-label={item.q} className="faq-answer" data-testid="faq-answer">
        <div className="min-h-0">
          <div className="px-5 pb-6 md:px-6">
            <p className="leading-relaxed text-fg/85"><Highlight text={item.a} query={query} /></p>
            {item.link && (
              <Link href={item.link.href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
                {item.link.label} <span aria-hidden>→</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
