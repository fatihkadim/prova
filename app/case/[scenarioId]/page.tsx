import { notFound } from "next/navigation";
import { getScenario } from "@/lib/scenarios";
import { serverConfig } from "@/lib/config";
import { TopBar } from "@/components/TopBar";
import { MODE_LABEL, characterRole } from "@/lib/labels";
import { PermissionGate } from "@/components/PermissionGate";

export default async function CasePage({ params }: { params: Promise<{ scenarioId: string }> }) {
  const { scenarioId } = await params;
  const s = getScenario(scenarioId);
  if (!s) notFound();
  const c = s.character;

  return (
    <>
      <TopBar />
      <main className="mx-auto box-content grid max-w-page gap-6 px-6 pb-24 pt-12 md:grid-cols-[1fr_320px]">
        <section className="card reveal p-8" style={{ "--i": 0 } as React.CSSProperties}>
          <span className="chip text-muted"><span className="h-1.5 w-1.5 rounded-full bg-fg" />{MODE_LABEL[s.mode]} · {s.durationMin} dk</span>
          <h1 className="text-shine mt-5 text-4xl font-semibold leading-tight tracking-tight">{s.title}</h1>
          <h2 className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-muted">Vaka özeti</h2>
          <p className="mt-3 text-[17px] leading-relaxed">{s.brief}</p>
          <h2 className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-muted">Rolünüz</h2>
          <p className="mt-3 text-[17px] leading-relaxed">{s.learnerRole}</p>
          <p className="glass mt-8 rounded-2xl p-4 text-sm leading-relaxed text-muted">
            Ses ve kamera yalnızca bu oturumda analiz için kullanılır; ham kayıt saklanmaz.
            Bütün senaryolar sentetiktir. Bu bir eğitim aracıdır; son değerlendirme eğitmene aittir.
          </p>
        </section>

        <aside className="flex flex-col gap-4">
          {c && (
            <div className="card reveal p-6 text-center" style={{ "--i": 1 } as React.CSSProperties}>
              <img src={`/characters/${c.name.toLocaleLowerCase("tr-TR")}-${c.startEmotion}.svg`} alt="" className="mx-auto h-28 w-28 rounded-full ring-1 ring-glass-border" />
              <p className="mt-4 text-lg font-semibold">{c.name}, {c.age}</p>
              <p className="text-sm text-muted first-letter:uppercase">{characterRole(s)}</p>
              {(c.quote || c.backstory) && (
                <div className="mt-4 border-t border-glass-border pt-4 text-left">
                  {c.quote && (
                    <blockquote className="border-l-2 border-fg/30 pl-4 text-[17px] italic leading-relaxed" data-testid="case-quote">
                      “{c.quote}”
                    </blockquote>
                  )}
                  {c.backstory && (
                    <p className={`${c.quote ? "mt-4" : ""} text-sm leading-relaxed text-muted`} data-testid="case-backstory">
                      {c.backstory}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          {s.question && (
            <div className="card reveal p-6" style={{ "--i": 1 } as React.CSSProperties}>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Mülakat sorusu</p>
              <p className="mt-2">“{s.question}”</p>
            </div>
          )}
          <div className="reveal" style={{ "--i": 2 } as React.CSSProperties}>
            <PermissionGate scenarioId={s.id} defaultInputMode={serverConfig.defaultInputMode()} />
          </div>
        </aside>
      </main>
    </>
  );
}
