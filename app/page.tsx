import Link from "next/link";
import type { Mode } from "@/lib/types";
import { scenariosByMode } from "@/lib/scenarios";
import { serverConfig } from "@/lib/config";
import { ScenarioCard } from "@/components/ScenarioCard";
import { TopBar } from "@/components/TopBar";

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
];

export default async function Home({ searchParams }: { searchParams: Promise<{ mod?: string }> }) {
  const { mod } = await searchParams;
  const mode: Mode = mod === "sahne" ? "sahne" : "zor-konusma";
  const scenarios = scenariosByMode(mode);

  return (
    <>
      <TopBar>
        {serverConfig.demoReplay() && (
          <Link href="/report/demo" className="btn-outline">Kayıtlı demo karnesi</Link>
        )}
      </TopBar>
      <main className="mx-auto box-content max-w-page px-6 pb-24 pt-16 md:pt-24">
        <div className="reveal" style={{ "--i": 0 } as React.CSSProperties}>
          <span className="chip text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-fg" />
            Sesli iletişim koçu
          </span>
        </div>
        <h1
          className="reveal text-shine mt-6 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl"
          style={{ "--i": 1 } as React.CSSProperties}
        >
          Ne prova etmek istiyorsunuz?
        </h1>
        <p className="reveal mt-5 max-w-xl text-lg text-muted md:text-xl" style={{ "--i": 2 } as React.CSSProperties}>
          Gerçek bir insanın karşısına çıkmadan önce sesli olarak deneyin.
        </p>

        <div className="mt-14 grid gap-5 md:grid-cols-2">
          {MODES.map((m, i) => {
            const active = mode === m.id;
            return (
              <div key={m.id} className="reveal" style={{ "--i": 3 + i } as React.CSSProperties}>
                <Link
                  href={`/?mod=${m.id}`}
                  scroll={false}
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
                </Link>
              </div>
            );
          })}
        </div>

        <div className="reveal mt-16 flex items-end justify-between" style={{ "--i": 5 } as React.CSSProperties}>
          <h2 className="text-2xl font-semibold">Senaryolar</h2>
          <span className="text-sm text-muted">{scenarios.length} senaryo</span>
        </div>
        <div key={mode} className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {scenarios.map((s, i) => (
            <div key={s.id} className="reveal" style={{ "--i": 6 + i } as React.CSSProperties}>
              <ScenarioCard scenario={s} />
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
