"use client";
// Senaryo çemberi: her yüz bir kez (aynı görseli kullanan senaryolar tek karoda toplanır) ortadaki
// "Kendi senaryonu oluştur"un etrafında dizilir. Seçili modun yüzleri öne çıkar. Bir yüzün üzerine gelince ya da basınca çember sola kayar,
// sağda o yüzün senaryoları açılır (üzerine gelince; basınca sabitlenir). Telefonda gösterilmez (kart listesi var).
import Link from "next/link";
import { useRef, useState } from "react";
import type { Emotion, Mode, Scenario } from "@/lib/types";
import { MODE_LABEL } from "@/lib/labels";
import { scenarioIdFor } from "@/lib/scenarios/ids";
import { CharacterAvatar } from "./CharacterAvatar";

interface Entry {
  key: string;
  href: string;
  name: string;
  role: string;
  mode: Mode;
  title: string;
  brief: string;
  durationMin: number;
  line?: string;
  mine: boolean;
}

export interface Face {
  /** Görsel kökü ya da (görsel yoksa) ad: aynı yüz bir kez gösterilir. */
  key: string;
  avatar?: string;
  name: string;
  emotion: Emotion;
  entries: Entry[];
}

/** Çemberde en fazla bu kadar yüz. */
const MAX = 14;

/** Senaryoları yüzlere göre gruplar: aynı görseli kullanan kişiler (ör. bütün mülakatçılar) tek yüzde toplanır. */
export function facesOf(scenarios: Scenario[]): Face[] {
  const faces = new Map<string, Face>();
  for (const s of scenarios) {
    const c = s.character;
    const options = s.counterparts ?? [];
    const people = options.length
      ? options.map((o) => ({ id: o.id, name: o.name, role: o.relation ?? c?.relation ?? MODE_LABEL[s.mode], avatar: o.avatar, href: `/case/${options.length > 1 ? scenarioIdFor(s.id, o.id) : s.id}` }))
      : [{ id: "", name: c?.name ?? s.title, role: c?.relation ?? MODE_LABEL[s.mode], avatar: c?.avatar, href: `/case/${s.id}` }];
    for (const p of people) {
      const key = p.avatar ?? p.name;
      const face = faces.get(key) ?? { key, avatar: p.avatar, name: p.name, emotion: c?.startEmotion ?? "sakin", entries: [] };
      face.entries.push({
        key: `${s.id}~${p.id}`, href: p.href, name: p.name, role: p.role, mode: s.mode, title: s.title, brief: s.brief,
        durationMin: s.durationMin, line: c?.quote ?? s.question, mine: !!s.custom?.owner,
      });
      faces.set(key, face);
    }
  }
  return [...faces.values()].slice(0, MAX);
}

export function ScenarioRing({ scenarios, mode, createHref }: { scenarios: Scenario[]; mode: Mode; createHref: string }) {
  const faces = facesOf(scenarios);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  // Panel açılınca çember sola kayar; o sırada imlecin altından geçen yüzler paneli değiştirmesin.
  const lockUntil = useRef(0);
  const hover = (key: string, now: number) => {
    if (now < lockUntil.current) return;
    if (!hovered && !selected) lockUntil.current = now + 650;
    setHovered(key);
  };
  // Üzerine gelinen yüz önce; yoksa tıklanıp sabitlenen yüz.
  const shown = hovered ?? selected;
  const face = faces.find((f) => f.key === shown) ?? null;
  const n = faces.length;
  if (n === 0) return null;
  // Seçili modun senaryoları önce.
  const entries = face ? [...face.entries].sort((a, b) => Number(b.mode === mode) - Number(a.mode === mode)) : [];

  return (
    <div className="hidden md:block" data-testid="scenario-ring">
      <div className={`ring-stage ${face ? "is-open" : ""}`} onMouseLeave={() => setHovered(null)}>
        <div className="ring-wrap">
          <div className="relative mx-auto aspect-square w-full max-w-[620px]">
            {faces.map((f, i) => {
              const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
              const active = f.entries.some((e) => e.mode === mode);
              const tilt = i % 2 === 0 ? -6 : 5;
              const isSel = f.key === shown;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setSelected(selected === f.key ? null : f.key)} // basınca sabitlenir; yeniden basınca bırakılır
                  onMouseEnter={(ev) => hover(f.key, ev.timeStamp)}
                  onFocus={() => setHovered(f.key)}
                  aria-pressed={isSel}
                  aria-label={`${f.name} · ${f.entries.length} senaryo`}
                  data-testid={`ring-${f.key}`}
                  data-active={active}
                  data-selected={isSel}
                  data-no-progress
                  className="ring-tile absolute"
                  style={{
                    // Yuvarlanır: sunucu ve tarayıcı aynı sayıyı yazsın (yoksa hidrasyon uyuşmazlığı).
                    left: `${(50 + 40 * Math.cos(angle)).toFixed(2)}%`,
                    top: `${(50 + 40 * Math.sin(angle)).toFixed(2)}%`,
                    "--tilt": `${tilt}deg`,
                    "--scale": active ? "1" : "0.82",
                    "--d": `${i * 35}ms`,
                  } as React.CSSProperties}
                >
                  <CharacterAvatar name={f.name} avatar={f.avatar} emotion={f.emotion} alt="" className="!h-full !w-full !rounded-[inherit]" />
                  {f.entries.length > 1 && (
                    <span className="absolute bottom-1 right-1 rounded-full bg-fg px-1.5 text-[10px] font-bold text-bg">{f.entries.length}</span>
                  )}
                  {f.entries.some((e) => e.mine) && <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-bg bg-fg" title="Senin senaryon" />}
                </button>
              );
            })}

            {/* Orta: kendi senaryonu oluştur */}
            <Link
              href={createHref}
              className="ring-center absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-2 text-center"
              data-testid="ring-create"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-fg/80" aria-hidden>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              </span>
              <span className="text-sm font-semibold">Kendi senaryonu oluştur</span>
            </Link>
          </div>
          {!face && <p className="mt-2 text-center text-sm text-muted">Bir yüzün üzerine gelin; o kişiyle hangi konuşmaları prova edebileceğinizi görün.</p>}
        </div>

        {/* Yana kayan bilgi paneli */}
        <aside className="ring-panel" aria-hidden={!face} data-testid="ring-panel">
          {face && (
            <div key={face.key} className="ring-panel-inner card flex h-full flex-col p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-4">
                  <CharacterAvatar name={face.name} avatar={face.avatar} emotion={face.emotion} alt="" className="h-16 w-16 shrink-0 !rounded-2xl ring-1 ring-glass-border" />
                  <div>
                    <p className="text-lg font-semibold">{[...new Set(face.entries.map((e) => e.name))].join(" · ")}</p>
                    <p className="text-sm text-muted">{face.entries.length} senaryo</p>
                  </div>
                </div>
                <button type="button" onClick={() => { setSelected(null); setHovered(null); }} className="rounded-full px-2 text-xl leading-none text-muted hover:text-fg" aria-label="Kapat" data-testid="ring-panel-close">×</button>
              </div>
              <ul className="mt-5 flex flex-col gap-3 overflow-y-auto">
                {entries.map((e) => (
                  <li key={e.key}>
                    <Link href={e.href} className="block rounded-2xl border border-glass-border p-4 transition-colors hover:bg-glass-strong" data-testid={`ring-entry-${e.key}`}>
                      <p className="text-xs text-muted">{MODE_LABEL[e.mode]} · {e.durationMin} dk{e.mine ? " · Senin senaryon" : ""}</p>
                      <p className="mt-1 font-semibold">{e.title}</p>
                      <p className="text-sm text-muted">{e.name}, {e.role}</p>
                      {e.line && <p className="mt-2 line-clamp-2 text-sm italic">“{e.line}”</p>}
                      <span className="mt-2 inline-block text-sm font-semibold">Provaya başla →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
