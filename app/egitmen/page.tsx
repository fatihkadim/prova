import Link from "next/link";
import { listSessions } from "@/lib/storage";
import { getScenario } from "@/lib/scenarios";
import { getRole } from "@/lib/role-server";
import { TopBar } from "@/components/TopBar";
import { InstructorOnly } from "@/components/InstructorOnly";
import { listFlags } from "@/lib/agents/assistant";

export const dynamic = "force-dynamic";

/** Eğitmen paneli: kaydedilen bütün oturumlar, onay bekleyenler üstte. */
export default async function EgitmenPage() {
  const { role, name } = await getRole();
  if (role !== "egitmen") return <InstructorOnly />;
  const sessions = (await listSessions()).sort((a, b) => Number(a.approved) - Number(b.approved));
  const waiting = sessions.filter((s) => !s.approved).length;

  return (
    <>
      <TopBar />
      <main className="mx-auto box-content max-w-page px-6 pb-24 pt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-shine text-4xl font-semibold tracking-tight">Merhaba {name}</h1>
          <div className="flex flex-wrap gap-2">
            <Link href="/telefon-botu" className="btn-outline" data-testid="open-phone-bot">Telefon botu</Link>
            <Link href="/egitmen/senaryo" className="btn-primary" data-testid="open-studio">Senaryo üret</Link>
          </div>
        </div>
        <p className="mt-3 text-muted" data-testid="waiting-count">
          {sessions.length === 0 ? "Henüz kaydedilmiş prova yok." : `${waiting} karne onay bekliyor, toplam ${sessions.length} prova.`}
        </p>
        <ul className="mt-8 flex flex-col gap-3">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link href={`/report/${s.id}`} className="card flex items-center justify-between gap-4 p-5" data-testid="instructor-session">
                <span>
                  <span className="block font-semibold">{getScenario(s.scenarioId)?.title ?? s.scenarioId}</span>
                  <span className="block text-sm text-muted">{new Date(s.createdAt).toLocaleString("tr-TR")}</span>
                  {listFlags(s).length > 0 && (
                    <span className="mt-1.5 flex flex-wrap gap-1.5" data-testid="attention-flags">
                      {listFlags(s).map((f) => <span key={f} className="chip text-amber-600 dark:text-amber-300">{f}</span>)}
                    </span>
                  )}
                </span>
                <span className={`rounded-full px-3 py-1 text-sm font-semibold ${s.approved ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                  {s.approved ? "Onaylı" : "Onay bekliyor"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
