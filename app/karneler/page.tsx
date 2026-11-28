import Link from "next/link";
import { listSessions } from "@/lib/storage";
import { getScenario } from "@/lib/scenarios";
import { mmssFromSec } from "@/lib/labels";
import { serverConfig } from "@/lib/config";
import { TopBar } from "@/components/TopBar";
import { DeleteDataButton } from "@/components/DeleteDataButton";
import { getViewer } from "@/lib/privacy/viewer-server";
import { activeConsent } from "@/lib/privacy/consent";

export const dynamic = "force-dynamic";

/** Bu cihazda yapılan provaların karneleri (eğitmen hepsini görür), en yenisi üstte. Tıklayınca o karne açılır. */
export default async function KarnelerPage() {
  const viewer = await getViewer();
  const isInstructor = viewer.role === "egitmen";
  const sessions = await listSessions(isInstructor ? {} : { owner: viewer.owner });
  const consent = activeConsent(viewer.owner);

  return (
    <>
      <TopBar />
      <main className="mx-auto box-content max-w-page px-6 pb-24 pt-12">
        <h1 className="text-shine text-4xl font-semibold tracking-tight">Karnelerim</h1>
        <p className="mt-3 text-muted" data-testid="report-count">
          {sessions.length === 0 ? "Henüz kaydedilmiş prova yok. Bir senaryo seçip ilk provanızı yapın." : `Toplam ${sessions.length} prova. Görmek istediğiniz karneye tıklayın.`}
          {!isInstructor && " Yalnızca bu cihazda yaptığınız provalar listelenir."}
        </p>
        <ul className="mt-8 flex flex-col gap-3">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link href={`/report/${s.id}`} className="card flex items-center justify-between gap-4 p-5" data-testid="report-row">
                <span className="min-w-0">
                  <span className="block font-semibold">{getScenario(s.scenarioId)?.title ?? s.scenarioId}</span>
                  <span className="block text-sm text-muted">
                    {new Date(s.createdAt).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" })}
                    {" · "}{s.inputMode === "voice" ? "sesli" : "yazılı"}
                    {s.durationSec > 0 && ` · ${mmssFromSec(s.durationSec)}`}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {s.score !== null && (
                    <span className="chip text-sm font-semibold" title="Karnenin sistem puanı">{s.score}/5</span>
                  )}
                  <span className={`rounded-full px-3 py-1 text-sm font-semibold ${s.approved ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                    {s.approved ? "Onaylı" : "Onay bekliyor"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {!isInstructor && consent && (
          <section className="card mt-10 p-5 text-sm" data-testid="my-data">
            <h2 className="font-bold">Verilerim</h2>
            <p className="mt-1 text-muted">
              Onay tarihi: {new Date(consent.grantedAt).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" })}.
              Karneler şifreli saklanır ve {serverConfig.retentionDays()} gün sonra kendiliğinden silinir.
              Onayınızı geri çekerseniz bu cihazdaki bütün karneleriniz hemen ve kalıcı olarak silinir.
            </p>
            <div className="mt-3"><DeleteDataButton kind="all" after="/" /></div>
          </section>
        )}
        {serverConfig.demoReplay() && (
          <p className="mt-8 text-sm text-muted">
            Kayıtlı örnek karne: <Link href="/report/demo" className="underline">demo karnesi</Link>
          </p>
        )}
      </main>
    </>
  );
}
