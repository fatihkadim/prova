import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { MyScenarioCreator } from "@/components/MyScenarioCreator";
import { getViewer } from "@/lib/privacy/viewer-server";
import { activeConsent } from "@/lib/privacy/consent";
import { personalScenarios } from "@/lib/scenarios/custom";

export const dynamic = "force-dynamic";

/** Kullanıcının kendi senaryosu: anlatır → yapay zekâ yazar → hemen prova eder. */
export default async function SenaryoOlustur({ searchParams }: { searchParams: Promise<{ tur?: string }> }) {
  const { tur } = await searchParams;
  const viewer = await getViewer();
  return (
    <>
      <TopBar />
      <main className="mx-auto box-content max-w-page px-6 pb-24 pt-12">
        <Link href="/" className="block w-fit text-sm text-muted hover:text-fg">← Senaryolar</Link>
        <span className="reveal chip mt-5 text-muted" style={{ "--i": 0 } as React.CSSProperties}>
          <span className="h-1.5 w-1.5 rounded-full bg-fg" />
          Kendi senaryonuz
        </span>
        <h1 className="reveal text-shine mt-4 text-4xl font-semibold tracking-tight md:text-5xl" style={{ "--i": 1 } as React.CSSProperties}>
          Hangi konuşmaya hazırlanıyorsunuz?
        </h1>
        <p className="reveal mt-3 max-w-2xl text-muted" style={{ "--i": 2 } as React.CSSProperties}>
          Yaklaşan zor bir görüşmeyi birkaç cümleyle anlatın. Yapay zekâ karşınızdaki kişiyi, onun bilmediğiniz
          kaygılarını ve soracağı soruları yazar; siz de gerçeğinden önce sesli olarak prova edersiniz.
        </p>
        <div className="reveal mt-8" style={{ "--i": 3 } as React.CSSProperties}>
          <MyScenarioCreator initial={personalScenarios(viewer.owner)} hasConsent={!!activeConsent(viewer.owner)} initialType={tur} />
        </div>
      </main>
    </>
  );
}
