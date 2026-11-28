import Link from "next/link";
import type { Mode } from "@/lib/types";
import { scenariosByMode } from "@/lib/scenarios";
import { serverConfig } from "@/lib/config";
import { ScenarioCard } from "@/components/ScenarioCard";
import { TopBar } from "@/components/TopBar";

const MODES: { id: Mode; title: string; desc: string }[] = [
  { id: "zor-konusma", title: "Zor Konuşma", desc: "Duygusal tepki veren sanal hasta yakınıyla kötü haber verme provası. SPIKES karnesi." },
  { id: "sahne", title: "Sahne", desc: "Mülakat ve sunum provası. Dolgu kelimeleri, hız, duraklama, ton." },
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
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="text-3xl font-extrabold tracking-tight">Ne prova etmek istiyorsunuz?</h1>
        <p className="mt-2 text-muted">Gerçek bir insanın karşısına çıkmadan önce sesli olarak deneyin.</p>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {MODES.map((m) => (
            <Link
              key={m.id}
              href={`/?mod=${m.id}`}
              data-testid={`mode-${m.id}`}
              className={`card p-6 transition ${mode === m.id ? "border-2 border-petrol shadow-sm" : "opacity-80 hover:opacity-100"}`}
            >
              <h2 className="text-xl font-bold text-petrol">{m.title}</h2>
              <p className="mt-2 text-sm text-muted">{m.desc}</p>
            </Link>
          ))}
        </div>

        <h2 className="mt-10 text-lg font-bold">Senaryolar</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {scenarios.map((s) => (
            <ScenarioCard key={s.id} scenario={s} />
          ))}
        </div>
      </main>
    </>
  );
}
