import { notFound } from "next/navigation";
import { canUseScenario, getScenario, withDefaultCounterpart } from "@/lib/scenarios";
import { getViewer } from "@/lib/privacy/viewer-server";
import { CounterpartPicker } from "@/components/CounterpartPicker";
import { serverConfig } from "@/lib/config";
import { TopBar } from "@/components/TopBar";
import { FirstSpeaker } from "@/components/FirstSpeaker";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { MODE_LABEL, characterRole } from "@/lib/labels";
import { PermissionGate } from "@/components/PermissionGate";
import { CaseVariantSwitch } from "@/components/CaseVariantSwitch";
import { CvGate } from "@/components/CvGate";
import type { Scenario } from "@/lib/types";

export default async function CasePage({ params }: { params: Promise<{ scenarioId: string }> }) {
  const { scenarioId } = await params;
  const found = getScenario(scenarioId);
  // Kullanıcının kendi senaryosu yalnızca sahibine açılır.
  if (!found || !canUseScenario(found, (await getViewer()).owner)) notFound();
  // Seçim yoksa varsayılan kişi (kadın); "Başla" her zaman seçili kişinin kimliğiyle açılır.
  const selected = withDefaultCounterpart(found);
  const base = getScenario(selected.baseId ?? selected.id)!;
  const options = base.counterparts ?? [];
  const defaultInputMode = serverConfig.defaultInputMode();

  // Kadın/erkek seçimi anında değişsin diye her kişinin sayfası baştan hazırlanır (sunucuya yeniden gidilmez).
  const variants: Record<string, React.ReactNode> = {};
  for (const o of options) {
    const v = getScenario(`${base.id}~${o.id}`);
    if (v) variants[o.id] = <CaseBody s={v} base={base} defaultInputMode={defaultInputMode} />;
  }
  const initial = selected.counterpartId ?? "";

  return (
    <>
      <TopBar />
      {variants[initial] ? (
        <CaseVariantSwitch initial={initial} variants={variants} />
      ) : (
        <CaseBody s={selected} base={base} defaultInputMode={defaultInputMode} />
      )}
    </>
  );
}

function CaseBody({ s, base, defaultInputMode }: { s: Scenario; base: Scenario; defaultInputMode: ReturnType<typeof serverConfig.defaultInputMode> }) {
  const c = s.character;
  return (
      <main className="mx-auto box-content grid max-w-page gap-6 px-6 pb-40 pt-12 md:grid-cols-[1fr_320px] md:pb-24">
        <section className="card reveal p-8" style={{ "--i": 0 } as React.CSSProperties} data-tour="vaka-ozet">
          <span className="chip text-muted"><span className="h-1.5 w-1.5 rounded-full bg-fg" />{MODE_LABEL[s.mode]} · {s.durationMin} dk</span>
          <h1 className="text-shine mt-5 text-4xl font-semibold leading-tight tracking-tight">{s.title}</h1>
          <h2 className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-muted">Vaka özeti</h2>
          <p className="mt-3 text-[17px] leading-relaxed">{s.brief}</p>
          <h2 className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-muted">Rolünüz</h2>
          <p className="mt-3 text-[17px] leading-relaxed">{s.learnerRole}</p>
          {/* Karşınızdaki kişi: vaka bilgisinin parçası (sağ sütun yalnızca seçim, ayarlar ve Başla). */}
          {c && (
            <div className="glass mt-6 rounded-2xl p-5" data-testid="case-character">
              <div className="flex items-center gap-4">
                <CharacterAvatar name={c.name} avatar={c.avatar} emotion={c.startEmotion} alt={c.name} className="h-16 w-16 shrink-0 ring-1 ring-glass-border" />
                <div className="min-w-0">
                  <p className="text-lg font-semibold">{c.name}, {c.age}</p>
                  <p className="text-sm text-muted first-letter:uppercase">{characterRole(s)}</p>
                </div>
              </div>
              {c.quote && (
                <blockquote className="mt-4 border-l-2 border-fg/30 pl-4 italic leading-relaxed" data-testid="case-quote">
                  “{c.quote}”
                </blockquote>
              )}
              {c.backstory && (
                <details className="group mt-3">
                  <summary className="cursor-pointer list-none text-sm font-semibold text-muted hover:text-fg">
                    <span className="inline-block transition-transform group-open:rotate-90">›</span> {c.name} hakkında
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-muted" data-testid="case-backstory">{c.backstory}</p>
                </details>
              )}
            </div>
          )}
          {s.question && (
            <div className="glass mt-6 rounded-2xl p-5" data-testid="case-interviewer">
              {!c && (
                <div className="mb-4 flex items-center gap-4">
                  <CharacterAvatar name={s.interviewer?.name ?? "Mülakatçı"} avatar={s.interviewer?.avatar} emotion="sakin" alt={s.interviewer?.name ?? "Mülakatçı"} className="h-16 w-16 shrink-0 ring-1 ring-glass-border" />
                  <div className="min-w-0">
                    <p className="text-lg font-semibold">{s.interviewer?.name ?? "Mülakatçı"}</p>
                    <p className="text-sm text-muted">{s.interviewer?.title ?? "İnsan kaynakları"}</p>
                  </div>
                </div>
              )}
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{s.needsCv ? "Mülakat soruları" : "Mülakat sorusu"}</p>
              <p className="mt-2">{s.needsCv ? "CV'nize göre hazırlanır: deneyimleriniz, projeleriniz ve kullandığınız araçlar üzerine." : `“${s.question}”`}</p>
            </div>
          )}
          <FirstSpeaker scenario={s} className="mt-6" />
          <p className="glass mt-8 rounded-2xl p-4 text-sm leading-relaxed text-muted">
            Sesiniz yalnızca bu oturumda yazıya çevrilmek ve analiz için kullanılır, ham kayıt saklanmaz; kamera görüntüsü cihazınızdan çıkmaz.
            Bütün senaryolar sentetiktir. Bu bir eğitim aracıdır; son değerlendirme eğitmene aittir.
          </p>
        </section>

        {/* Sağ sütun: kişi seçimi, prova ayarları ve "Başla" (kaydırmadan görünsün). */}
        <aside className="flex flex-col gap-4">
          <div className="reveal" style={{ "--i": 1 } as React.CSSProperties}>
            <CounterpartPicker base={base} selectedId={s.counterpartId ?? ""} />
          </div>
          <div className="reveal" style={{ "--i": 1 } as React.CSSProperties}>
            {s.needsCv ? (
              <CvGate baseId={base.id} scenarioId={s.id} interviewerName={s.interviewer?.name ?? "Mülakatçı"}>
                <PermissionGate scenarioId={s.id} defaultInputMode={defaultInputMode} />
              </CvGate>
            ) : (
              <PermissionGate scenarioId={s.id} defaultInputMode={defaultInputMode} />
            )}
          </div>
        </aside>
      </main>
  );
}
