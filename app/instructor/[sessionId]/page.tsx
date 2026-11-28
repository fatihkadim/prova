import { notFound } from "next/navigation";
import { getViewer } from "@/lib/privacy/viewer-server";
import { openSessionForView } from "@/lib/privacy/access";
import { getScenario } from "@/lib/scenarios";
import { TopBar } from "@/components/TopBar";
import { InstructorForm } from "@/components/InstructorForm";
import { InstructorOnly } from "@/components/InstructorOnly";
import { getRole } from "@/lib/role-server";

// Ekran 5 — "olsa iyi olur". Minimal çalışan sürüm: adım durumlarını düzenle + not + Onayla.
export default async function InstructorPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  if ((await getRole()).role !== "egitmen") return <InstructorOnly />;
  // Karnenin tamamı (alıntılar dahil) gösterildiği için görüntüleme erişim kaydına geçer.
  const rec = await openSessionForView(await getViewer(), sessionId);
  if (!rec) notFound();
  const session = rec.session;
  const scenario = getScenario(session.scenarioId);
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-2xl font-extrabold">Eğitmen onayı · {scenario?.title}</h1>
        <InstructorForm session={session} />
      </main>
    </>
  );
}
