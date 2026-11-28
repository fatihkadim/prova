"use client";
// Senaryo çemberi: her senaryodaki kişi (kadın/erkek seçenekleri ayrı) ortadaki "Kendi senaryonu oluştur"un
// etrafında yuvarlatılmış fotoğraf karolar olarak dizilir. Seçili modun kişileri öne çıkar, diğerleri soluklaşır.
// Üzerine gelince altta senaryonun ayrıntısı görünür; tıklayınca vaka sayfası açılır. Telefonda gösterilmez (liste var).
import Link from "next/link";
import { useState } from "react";
import type { Mode, Scenario } from "@/lib/types";
import { MODE_LABEL } from "@/lib/labels";
import { scenarioIdFor } from "@/lib/scenarios/ids";
import { CharacterAvatar } from "./CharacterAvatar";

interface Person {
  key: string;
  href: string;
  name: string;
  role: string;
  avatar?: string;
  emotion: NonNullable<Scenario["character"]>["startEmotion"];
  mode: Mode;
  title: string;
  durationMin: number;
  line?: string;
  mine: boolean;
}

/** Çemberde en fazla bu kadar kişi (fazlası listede kalır). */
const MAX = 14;

export function peopleOf(scenarios: Scenario[]): Person[] {
  const out: Person[] = [];
  for (const s of scenarios) {
    const c = s.character;
    const line = c?.quote ?? s.question;
    const base = { mode: s.mode, title: s.title, durationMin: s.durationMin, line, mine: !!s.custom?.owner, emotion: c?.startEmotion ?? ("sakin" as const) };
    const options = s.counterparts ?? [];
    if (options.length > 0) {
      for (const o of options) {
        out.push({
          ...base, key: `${s.id}~${o.id}`, href: `/case/${options.length > 1 ? scenarioIdFor(s.id, o.id) : s.id}`,
          name: o.name, role: o.relation ?? c?.relation ?? MODE_LABEL[s.mode], avatar: o.avatar,
        });
      }
    } else {
      out.push({ ...base, key: s.id, href: `/case/${s.id}`, name: c?.name ?? s.title, role: c?.relation ?? MODE_LABEL[s.mode], avatar: c?.avatar });
    }
  }
  return out.slice(0, MAX);
}

export function ScenarioRing({ scenarios, mode, createHref }: { scenarios: Scenario[]; mode: Mode; createHref: string }) {
  const people = peopleOf(scenarios);
  const [focus, setFocus] = useState<Person | null>(null);
  const n = people.length;
  if (n === 0) return null;

  return (
    <div className="hidden md:block" data-testid="scenario-ring">
      <div className="relative mx-auto aspect-square w-full max-w-[620px]">
        {people.map((p, i) => {
          const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
          const active = p.mode === mode;
          const tilt = i % 2 === 0 ? -6 : 5;
          return (
            <Link
              key={p.key}
              href={p.href}
              onMouseEnter={() => setFocus(p)}
              onFocus={() => setFocus(p)}
              onMouseLeave={() => setFocus(null)}
              onBlur={() => setFocus(null)}
              aria-label={`${p.name} · ${p.title}`}
              data-testid={`ring-${p.key}`}
              data-active={active}
              className="ring-tile group absolute"
              style={{
                // Yuvarlanır: sunucu ve tarayıcı aynı sayıyı yazsın (yoksa hidrasyon uyuşmazlığı).
                left: `${(50 + 40 * Math.cos(angle)).toFixed(2)}%`,
                top: `${(50 + 40 * Math.sin(angle)).toFixed(2)}%`,
                "--tilt": `${tilt}deg`,
                "--scale": active ? "1" : "0.82",
                "--d": `${i * 35}ms`,
              } as React.CSSProperties}
            >
              <CharacterAvatar name={p.name} avatar={p.avatar} emotion={p.emotion} alt="" className="!h-full !w-full !rounded-[inherit]" />
              {p.mine && <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-bg bg-fg" title="Senin senaryon" />}
            </Link>
          );
        })}

        {/* Orta: kendi senaryonu oluştur */}
        <Link
          href={createHref}
          className="ring-center absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-2 text-center"
          data-testid="ring-create"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-fg/80 transition-transform duration-500 group-hover:rotate-90" aria-hidden>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </span>
          <span className="text-sm font-semibold">Kendi senaryonu oluştur</span>
        </Link>
      </div>

      {/* Üzerine gelinen kişinin senaryosu */}
      <div className="mx-auto -mt-2 min-h-[4.5rem] max-w-xl text-center" aria-live="polite" data-testid="ring-caption">
        {focus ? (
          <>
            <p className="text-sm text-muted">{MODE_LABEL[focus.mode]} · {focus.durationMin} dk{focus.mine ? " · Senin senaryon" : ""}</p>
            <p className="mt-1 text-lg font-semibold">{focus.title} <span className="font-normal text-muted">· {focus.name}, {focus.role}</span></p>
            {focus.line && <p className="mt-1 truncate text-sm italic text-muted">“{focus.line}”</p>}
          </>
        ) : (
          <p className="pt-4 text-sm text-muted">Bir kişinin üzerine gelin; tıklayınca o konuşmayı prova edersiniz.</p>
        )}
      </div>
    </div>
  );
}
