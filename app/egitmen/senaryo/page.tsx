import Link from "next/link";
import { getRole } from "@/lib/role-server";
import { TopBar } from "@/components/TopBar";
import { InstructorOnly } from "@/components/InstructorOnly";
import { ScenarioStudio } from "@/components/ScenarioStudio";
import { loadCustomScenarios } from "@/lib/scenarios/custom";

export const dynamic = "force-dynamic";

/** Senaryo stüdyosu: eğitmen kendi senaryosunu yapay zekâyla üretir, dener ve yayınlar. */
export default async function SenaryoStudyosu() {
  const { role } = await getRole();
  if (role !== "egitmen") return <InstructorOnly />;
  return (
    <>
      <TopBar />
      <main className="mx-auto box-content max-w-page px-6 pb-24 pt-12">
        <Link href="/egitmen" className="block w-fit text-sm text-muted hover:text-fg">← Eğitmen paneli</Link>
        <span className="reveal chip mt-5 text-muted" style={{ "--i": 0 } as React.CSSProperties}>
          <span className="h-1.5 w-1.5 rounded-full bg-fg" />
          Senaryo üretici ajan
        </span>
        <h1 className="reveal text-shine mt-4 text-4xl font-semibold tracking-tight md:text-5xl" style={{ "--i": 1 } as React.CSSProperties}>Kendi senaryonuzu yazdırın</h1>
        <p className="reveal mt-3 max-w-2xl text-muted" style={{ "--i": 2 } as React.CSSProperties}>
          Durumu birkaç cümleyle anlatın. Ajan karakteri, gizli bilgileri ve soruları yazar; simüle bir öğrenci onunla kısa bir
          deneme konuşması yapar. Siz onaylayıp kaydetmeden senaryo hiçbir öğrenciye görünmez.
        </p>
        <div className="reveal mt-8" style={{ "--i": 3 } as React.CSSProperties}>
          <ScenarioStudio published={loadCustomScenarios()} />
        </div>
      </main>
    </>
  );
}
