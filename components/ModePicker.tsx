"use client";

import { useState } from "react";
import type { Mode, Scenario } from "@/lib/types";
import Link from "next/link";
import { ScenarioCard } from "@/components/ScenarioCard";
import { ScenarioRing } from "@/components/ScenarioRing";
import { USER_TYPES } from "@/lib/scenarios/contexts";

const MODES: { id: Mode; title: string; desc: string; icon: React.ReactNode }[] = [
  {
    id: "zor-konusma",
    title: "Zor Konuşma",
    desc: "Kötü haber, zor geri bildirim, kırgınlık: duygusal tepki veren bir karakterle prova. Sağlık, iş ve günlük hayat. SPIKES karnesi.",
    icon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  },
  {
    id: "sahne",
    title: "Mülakat ve Sunum",
    desc: "Mülakat ve sunum provası. Dolgu kelimeleri, hız, duraklama, ton.",
    icon: (
      <>
        <rect x="9" y="2" width="6" height="12" rx="3" />
        <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8" />
      </>
    ),
  },
  {
    id: "satis",
    title: "Satış",
    desc: "Satış, ikna ve pazarlık: itiraz eden karşı tarafla görüşme provası. İhtiyaç, değer, itiraz ve kapanış karnesi.",
    icon: (
      <>
        <path d="M3 17l6-6 4 4 8-8" />
        <path d="M14 7h7v7" />
      </>
    ),
  },
];

/**
 * Mod kartları + senaryo listesi. Mod değişimi tamamen tarayıcıda olur (sunucuya gidilmez):
 * senaryolar zaten sayfada, yalnız adres çubuğu ?mod= ile güncellenir (paylaşılabilir/yenilenebilir kalır).
 */
export function ModePicker({ initialMode, scenarios }: { initialMode: Mode; scenarios: Record<Mode, Scenario[]> }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const list = scenarios[mode];

  const choose = (e: React.MouseEvent<HTMLAnchorElement>, id: Mode) => {
    // Yeni sekmede açma vb. tarayıcı davranışlarını bozma
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (id === mode) return;
    setMode(id);
    window.history.replaceState(null, "", `/?mod=${id}`);
  };

  return (
    <>
      <div className="mt-14 grid gap-5 md:grid-cols-3" data-tour="modlar">
        {MODES.map((m, i) => {
          const active = mode === m.id;
          return (
            <div key={m.id} className="reveal" style={{ "--i": 3 + i } as React.CSSProperties}>
              <a
                href={`/?mod=${m.id}`}
                onClick={(e) => choose(e, m.id)}
                data-no-progress // sayfa değişmez, yalnız adres güncellenir: geçiş göstergesi çıkmasın
                data-testid={`mode-${m.id}`}
                aria-current={active ? "page" : undefined}
                className={`card tilt block h-full p-7 ${active ? "!border-fg/40 bg-glass-strong" : "opacity-70 hover:opacity-100"}`}
              >
                <div className="flex items-start justify-between">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-colors duration-500 ${active ? "bg-fg text-bg" : "glass text-fg"}`}>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      {m.icon}
                    </svg>
                  </span>
                  <span className={`h-2 w-2 rounded-full bg-fg transition-all duration-500 ${active ? "scale-100 opacity-100" : "scale-0 opacity-0"}`} />
                </div>
                <h2 className="mt-6 text-2xl font-semibold">{m.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{m.desc}</p>
              </a>
            </div>
          );
        })}
      </div>

      <div className="reveal mt-16 flex items-end justify-between" style={{ "--i": 5 } as React.CSSProperties}>
        <h2 className="text-2xl font-semibold">Senaryolar</h2>
        <span className="text-sm text-muted">{list.length} senaryo</span>
      </div>
      {/* Çember: bütün senaryoların kişileri; seçili modunkiler öne çıkar. Altında ayrıntılı liste. */}
      <div className="reveal mt-6" style={{ "--i": 6 } as React.CSSProperties}>
        <ScenarioRing scenarios={[...scenarios["zor-konusma"], ...scenarios.sahne, ...scenarios.satis]} mode={mode} createHref={`/senaryo-olustur?tur=${USER_TYPES.find((t) => t.mode === mode)!.id}`} />
      </div>
      {/* key={mode}: mod değişince kartlar kısa ve hızlı bir girişle yeniden gelir */}
      <div key={mode} className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-tour="senaryolar">
        {list.map((s, i) => (
          <div key={s.id} className="swap-in" style={{ "--i": i } as React.CSSProperties}>
            <ScenarioCard scenario={s} />
          </div>
        ))}
        {/* Bu modda kendi senaryonu oluştur: türler bu moda ait olanlarla açılır */}
        <div className="swap-in" style={{ "--i": list.length } as React.CSSProperties}>
          <Link
            href={`/senaryo-olustur?tur=${USER_TYPES.find((t) => t.mode === mode)!.id}`}
            className="card group flex h-full flex-col items-start justify-center gap-3 border-dashed p-6"
            data-testid={`create-in-${mode}`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-coral text-white" aria-hidden>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            </span>
            <span className="text-lg font-semibold">Kendi senaryonu oluştur</span>
            <span className="text-sm text-muted">
              {USER_TYPES.filter((t) => t.mode === mode).map((t) => t.title).join(" · ")}
            </span>
          </Link>
        </div>
      </div>
    </>
  );
}
