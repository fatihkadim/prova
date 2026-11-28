import Link from "next/link";
import type { Mode } from "@/lib/types";
import { scenariosByMode } from "@/lib/scenarios";
import { serverConfig } from "@/lib/config";
import { ModePicker } from "@/components/ModePicker";
import { TopBar } from "@/components/TopBar";

export default async function Home({ searchParams }: { searchParams: Promise<{ mod?: string }> }) {
  const { mod } = await searchParams;
  const mode: Mode = mod === "sahne" || mod === "satis" ? mod : "zor-konusma";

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

        <ModePicker initialMode={mode} scenarios={{ "zor-konusma": scenariosByMode("zor-konusma"), sahne: scenariosByMode("sahne"), satis: scenariosByMode("satis") }} />
      </main>
    </>
  );
}
