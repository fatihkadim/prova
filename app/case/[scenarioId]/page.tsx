import { notFound } from "next/navigation";
import { getScenario } from "@/lib/scenarios";
import { serverConfig } from "@/lib/config";
import { TopBar } from "@/components/TopBar";
import { PermissionGate } from "@/components/PermissionGate";

export default async function CasePage({ params }: { params: Promise<{ scenarioId: string }> }) {
  const { scenarioId } = await params;
  const s = getScenario(scenarioId);
  if (!s) notFound();
  const c = s.character;

  return (
    <>
      <TopBar />
      <main className="mx-auto grid max-w-5xl gap-6 px-6 py-10 md:grid-cols-[1fr_320px]">
        <section className="card p-6">
          <p className="text-sm font-semibold text-coral">{s.mode === "zor-konusma" ? "Zor Konuşma" : "Sahne"} · {s.durationMin} dk</p>
          <h1 className="mt-1 text-2xl font-extrabold">{s.title}</h1>
          <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-muted">Vaka özeti</h2>
          <p className="mt-2 leading-relaxed">{s.brief}</p>
          <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-muted">Rolünüz</h2>
          <p className="mt-2">{s.learnerRole}</p>
          <p className="mt-8 rounded-xl bg-cream p-4 text-sm text-muted">
            Ses{s.mode === "sahne" ? " ve kamera" : ""} yalnızca bu oturumda analiz için kullanılır; ham kayıt saklanmaz.
            Bütün senaryolar sentetiktir. Bu bir eğitim aracıdır; son değerlendirme eğitmene aittir.
          </p>
        </section>

        <aside className="flex flex-col gap-4">
          {c && (
            <div className="card p-5 text-center">
              <img src={`/characters/${c.name.toLocaleLowerCase("tr-TR")}-${c.startEmotion}.svg`} alt="" className="mx-auto h-28 w-28" />
              <p className="mt-3 text-lg font-bold">{c.name}, {c.age}</p>
              <p className="text-sm text-muted">Hastanın {c.relation}</p>
            </div>
          )}
          {s.question && (
            <div className="card p-5">
              <p className="text-sm font-bold text-muted">Mülakat sorusu</p>
              <p className="mt-2">“{s.question}”</p>
            </div>
          )}
          <PermissionGate scenarioId={s.id} needsCamera={s.mode === "sahne"} defaultInputMode={serverConfig.defaultInputMode()} />
        </aside>
      </main>
    </>
  );
}
