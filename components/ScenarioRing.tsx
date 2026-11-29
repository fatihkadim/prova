"use client";
// Ana sayfa başlığının sağındaki senaryo çemberi: her yüz bir kez (aynı görseli kullanan senaryolar tek karoda toplanır).
// Çember kendiliğinden döner: sıradaki yüz en üste gelir ve onun senaryosunun kutucuğu çemberin ortasında açılır.
// Bir yüzün birden çok senaryosu varsa yüz üstte kalırken senaryoları sırayla gösterilir.
// Üzerine gelince ya da klavyeyle içine girince durur; yüze basınca o yüze atlar; düğmeyle durdurulup sürdürülebilir.
// "Hareketi azalt" açıksa kendiliğinden dönmez. Geniş ekran dışında gösterilmez (aşağıda kart listesi var).
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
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
/** Her senaryo kutucuğunun açık kaldığı süre. */
export const STEP_MS = 4500;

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

/** Yüz değişince çemberin dönüşü (yüz adımı cinsinden): ileri gidişte hep ileri, atlamada en kısa yönden. */
export function nextPos(pos: number, fromFace: number, toFace: number, n: number, shortest: boolean): number {
  let delta = (((toFace - fromFace) % n) + n) % n;
  if (shortest && delta > n / 2) delta -= n;
  return pos + delta;
}

const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function ScenarioRing({ scenarios }: { scenarios: Scenario[] }) {
  const faces = useMemo(() => facesOf(scenarios), [scenarios]);
  const steps = useMemo(() => faces.flatMap((f, fi) => f.entries.map((e) => ({ fi, e }))), [faces]);
  const [{ step, pos }, setView] = useState({ step: 0, pos: 0 });
  const [hovering, setHovering] = useState(false);
  // null: kullanıcı henüz seçmedi → "hareketi azalt" açıksa durur, değilse döner.
  const [userChoice, setUserChoice] = useState<boolean | null>(null);
  const reduceMotion = useSyncExternalStore(subscribeReducedMotion, () => window.matchMedia(REDUCE).matches, () => false);
  const userPaused = userChoice ?? reduceMotion;
  const setUserPaused = (v: boolean) => setUserChoice(v);
  const [hidden, setHidden] = useState(false);
  // Durdurulup sürdürülünce ilerleme çubuğu baştan başlasın (zamanlayıcıyla aynı anda).
  const [run, setRun] = useState(0);

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const n = faces.length;
  const paused = hovering || userPaused || hidden;
  const go = (to: number, shortest: boolean) =>
    setView((v) => {
      const target = ((to % steps.length) + steps.length) % steps.length;
      return { step: target, pos: nextPos(v.pos, steps[v.step]!.fi, steps[target]!.fi, n, shortest) };
    });

  useEffect(() => {
    if (paused || steps.length < 2) return;
    const t = window.setTimeout(() => go(step + 1, false), STEP_MS);
    return () => window.clearTimeout(t);
    // go her çizimde yeni; adım, duraklama ve yeniden başlatma değişince kurulması yeterli
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, paused, run, steps.length]);

  if (n === 0 || steps.length === 0) return null;
  const current = steps[Math.min(step, steps.length - 1)]!;
  const e = current.e;
  const orbit = `${(-pos * 360) / n}deg`;

  const resume = () => {
    setUserPaused(false);
    setRun((r) => r + 1);
  };

  return (
    <div
      className="hero-ring hidden lg:block"
      data-testid="scenario-ring"
      data-paused={paused}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => { setHovering(false); setRun((r) => r + 1); }}
      onFocus={() => setHovering(true)}
      onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) { setHovering(false); setRun((r) => r + 1); } }}
    >
      <div className="relative mx-auto aspect-square w-full max-w-[540px]">
        <div className="hero-ring-orbit absolute inset-0" style={{ "--orbit": orbit } as React.CSSProperties}>
          {faces.map((f, i) => {
            const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
            const isSel = i === current.fi;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => go(steps.findIndex((s) => s.fi === i), true)}
                aria-pressed={isSel}
                aria-label={`${f.name} · ${f.entries.length} senaryo`}
                data-testid={`ring-${f.key}`}
                data-selected={isSel}
                data-no-progress
                className="ring-tile absolute"
                style={{
                  // Yuvarlanır: sunucu ve tarayıcı aynı sayıyı yazsın (yoksa hidrasyon uyuşmazlığı).
                  left: `${(50 + 41 * Math.cos(angle)).toFixed(2)}%`,
                  top: `${(50 + 41 * Math.sin(angle)).toFixed(2)}%`,
                  "--tilt": `${i % 2 === 0 ? -6 : 5}deg`,
                  "--d": `${i * 35}ms`,
                } as React.CSSProperties}
              >
                <CharacterAvatar name={f.name} avatar={f.avatar} emotion={f.emotion} alt="" className="!h-full !w-full !rounded-[inherit]" />
                {f.entries.length > 1 && (
                  <span className="absolute bottom-1 right-1 rounded-full bg-fg px-1.5 text-[10px] font-bold text-bg">{f.entries.length}</span>
                )}
                {f.entries.some((x) => x.mine) && <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-bg bg-fg" title="Senin senaryon" />}
              </button>
            );
          })}
        </div>

        {/* Orta: sıradaki senaryonun kutucuğu */}
        <div className="hero-ring-card absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <Link key={e.key} href={e.href} className="hero-ring-card-inner card block p-5" data-testid="ring-card">
            <p className="text-xs text-muted">{MODE_LABEL[e.mode]} · {e.durationMin} dk{e.mine ? " · Senin senaryon" : ""}</p>
            <p className="mt-1 font-semibold leading-snug">{e.title}</p>
            <p className="text-sm text-muted">{e.name}, {e.role}</p>
            {e.line && <p className="mt-2 line-clamp-3 text-sm italic">“{e.line}”</p>}
            <span className="mt-3 inline-block text-sm font-semibold">Provaya başla →</span>
          </Link>
          <div className="mt-3 flex items-center justify-center gap-3">
            <span className="hero-ring-bar" aria-hidden>
              {!paused && steps.length > 1 && <span key={`${step}-${run}`} style={{ animationDuration: `${STEP_MS}ms` }} />}
            </span>
            <span className="text-xs tabular-nums text-muted" aria-hidden>{step + 1}/{steps.length}</span>
            <button
              type="button"
              onClick={() => (userPaused ? resume() : setUserPaused(true))}
              className="rounded-full px-1 text-xs font-semibold text-muted hover:text-fg"
              aria-label={userPaused ? "Çemberi döndür" : "Çemberi durdur"}
              data-testid="ring-toggle"
            >
              {userPaused ? "▶" : "❚❚"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
