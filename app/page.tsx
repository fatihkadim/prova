import Link from "next/link";
import type { Mode } from "@/lib/types";
import { scenariosByMode } from "@/lib/scenarios";
import { personalScenarios } from "@/lib/scenarios/custom";
import { serverConfig } from "@/lib/config";
import { ModePicker } from "@/components/ModePicker";
import { TopBar } from "@/components/TopBar";
import { listSessions } from "@/lib/storage";
import { getViewer } from "@/lib/privacy/viewer-server";

/** Herkese açık senaryolar + bu cihazın kendi senaryoları (kendi senaryoları kendi modunun başında). */
function withMine(owner: string | null): Record<Mode, ReturnType<typeof scenariosByMode>> {
  const mine = personalScenarios(owner);
  const of = (m: Mode) => [...mine.filter((s) => s.mode === m), ...scenariosByMode(m)];
  return { "zor-konusma": of("zor-konusma"), sahne: of("sahne"), satis: of("satis") };
}

export default async function Home({ searchParams }: { searchParams: Promise<{ mod?: string }> }) {
  const { mod } = await searchParams;
  const mode: Mode = mod === "sahne" || mod === "satis" ? mod : "zor-konusma";
  // Antrenör kartı yalnızca liste özetinden (şifre çözülmez): son 5 provanın ortalama puanı.
  const viewer = await getViewer();
  const recent = viewer.role === "egitmen" ? [] : (await listSessions({ owner: viewer.owner })).slice(0, 5);
  const scored = recent.filter((s) => s.score !== null);
  const avg = scored.length ? Math.round((scored.reduce((a, s) => a + s.score!, 0) / scored.length) * 10) / 10 : null;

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

        {recent.length > 0 && (
          <Link href="/antrenor" className="reveal card group mt-8 flex max-w-xl items-center gap-4 p-4 pr-5" style={{ "--i": 3 } as React.CSSProperties} data-testid="home-trainer">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fg text-bg" aria-hidden>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17l6-6 4 4 8-8" /><path d="M14 7h7v7" /></svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Kişisel antrenörünüz hazır</span>
              <span className="block text-sm text-muted">
                Son {recent.length} prova{avg !== null ? ` · ortalama ${avg.toLocaleString("tr-TR")}/5` : ""} · neyi çalışmanız gerektiğine bakın
              </span>
            </span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="transition-transform duration-500 group-hover:translate-x-1.5"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
          </Link>
        )}

        <Link href="/senaryo-olustur" className="reveal card group mt-4 flex max-w-xl items-center gap-4 p-4 pr-5" style={{ "--i": 3 } as React.CSSProperties} data-testid="home-create">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-coral text-white" aria-hidden>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Kendi senaryonu oluştur</span>
            <span className="block text-sm text-muted">Hazırlandığın gerçek görüşmeyi anlat; yapay zekâ karşındaki kişiyi yazsın, sen prova et</span>
          </span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="transition-transform duration-500 group-hover:translate-x-1.5"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
        </Link>

        <ModePicker initialMode={mode} scenarios={withMine(viewer.owner)} />
      </main>
    </>
  );
}
