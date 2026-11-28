"use client";

import { useState } from "react";
import type { Mode, Scenario } from "@/lib/types";
import { ScenarioCard } from "@/components/ScenarioCard";

const MODES: { id: Mode; title: string; desc: string; icon: React.ReactNode }[] = [
  {
    id: "zor-konusma",
    title: "Zor Konuşma",
    desc: "Duygusal tepki veren sanal hasta yakınıyla kötü haber verme provası. SPIKES karnesi.",
    icon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  },
  {
    id: "sahne",
    title: "Sahne",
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
    desc: "İtiraz eden müşteriyle satış görüşmesi provası. İhtiyaç, değer, itiraz ve kapanış karnesi.",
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
      {/* key={mode}: mod değişince kartlar kısa ve hızlı bir girişle yeniden gelir */}
      <div key={mode} className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-tour="senaryolar">
        {list.map((s, i) => (
          <div key={s.id} className="swap-in" style={{ "--i": i } as React.CSSProperties}>
            <ScenarioCard scenario={s} />
          </div>
        ))}
      </div>
    </>
  );
}
