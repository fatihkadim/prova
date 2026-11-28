"use client";
// Hukuki metin düzeni: yapışkan içindekiler (okunan bölüm vurgulanır), okuma ilerleme çubuğu, yazdırma.
import Link from "next/link";
import { useEffect, useState } from "react";

export interface LegalSection { id: string; title: string }

export function LegalDoc({ title, kicker, intro, sections, version, effectiveDate, related, children }: {
  title: string;
  kicker: string;
  intro: React.ReactNode;
  sections: LegalSection[];
  version: string;
  effectiveDate: string;
  related: { href: string; label: string }[];
  children: React.ReactNode;
}) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    els.forEach((e) => io.observe(e));
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      setProgress(max > 0 ? Math.min(1, h.scrollTop / max) : 0);
      // Sayfanın sonundaki kısa bölümler okuma bandına hiç giremez: en alta gelince son bölüm seçilir.
      const lastId = sections[sections.length - 1]?.id;
      if (lastId && max > 0 && max - h.scrollTop < 4) setActive(lastId);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [sections]);

  return (
    <>
      <div className="legal-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden />
      <main className="mx-auto box-content max-w-page px-6 pb-24 pt-12">
        <span className="reveal chip text-muted" style={{ "--i": 0 } as React.CSSProperties}>
          <span className="h-1.5 w-1.5 rounded-full bg-fg" />
          {kicker}
        </span>
        <h1 className="reveal text-shine mt-5 max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl" style={{ "--i": 1 } as React.CSSProperties}>{title}</h1>
        <div className="reveal mt-4 max-w-3xl text-muted" style={{ "--i": 2 } as React.CSSProperties}>{intro}</div>
        <p className="reveal mt-3 text-xs text-muted" style={{ "--i": 3 } as React.CSSProperties}>
          Yürürlük tarihi: {effectiveDate} · Metin sürümü: {version}
          <button type="button" className="ml-3 underline print:hidden" onClick={() => window.print()} data-no-progress>Yazdır / PDF</button>
        </p>

        <div className="mt-10 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <nav className="reveal print:hidden lg:sticky lg:top-28 lg:self-start" style={{ "--i": 4 } as React.CSSProperties} aria-label="İçindekiler">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">İçindekiler</p>
            <ol className="mt-3 flex max-h-[60vh] flex-col gap-0.5 overflow-y-auto border-l border-line text-sm">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className={`-ml-px block border-l-2 py-1.5 pl-3 transition-all duration-300 ${active === s.id ? "border-fg font-semibold text-fg" : "border-transparent text-muted hover:text-fg"}`}
                    data-no-progress
                  >
                    <span className="tabular-nums opacity-60">{i + 1}.</span> {s.title}
                  </a>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-col gap-2 text-sm">
              {related.map((r) => <Link key={r.href} href={r.href} className="btn-outline justify-start">{r.label} →</Link>)}
            </div>
          </nav>
          <article className="legal-body flex min-w-0 flex-col gap-6 text-[15px] leading-relaxed">{children}</article>
        </div>
      </main>
    </>
  );
}
