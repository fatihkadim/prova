import Link from "next/link";
import { notFound } from "next/navigation";
import { getScenario } from "@/lib/scenarios";
import { accessLog, DEMO_SESSION_ID, loadSessionRecord, logAccess } from "@/lib/storage";
import { actorLabel, canView } from "@/lib/privacy/consent";
import { getViewer } from "@/lib/privacy/viewer-server";
import { DeleteDataButton } from "@/components/DeleteDataButton";
import { THRESHOLDS } from "@/lib/config";
import { fmtSec } from "@/lib/labels";
import { wpmLabel } from "@/lib/metrics/wpm";
import { TopBar } from "@/components/TopBar";
import { MetricTile } from "@/components/MetricTile";
import { ReportSales, ReportSpikes, countDoneSteps } from "@/components/ReportSpikes";
import { ReportStage } from "@/components/ReportStage";
import { SuggestionCard } from "@/components/SuggestionCard";
import { TurkishStyleCard } from "@/components/TurkishStyleCard";
import { ReportHighlights } from "@/components/ReportHighlights";
import { computePlaza } from "@/lib/metrics/plaza";
import { computeAddress } from "@/lib/metrics/address";
import { computeCourtesy, occasionOf } from "@/lib/metrics/courtesy";
import { contextOf } from "@/lib/scenarios/contexts";
import { FillerTimeline } from "@/components/FillerTimeline";
import { EmotionLine } from "@/components/EmotionLineLazy";
import { ReportTranscript } from "@/components/ReportTranscript";
import { userSegments } from "@/lib/audio/segments";
import { SelfRating } from "@/components/SelfRating";
import { SurveyGate } from "@/components/SurveyGate";
import { EvidenceReview } from "@/components/EvidenceReview";
import { systemScore } from "@/lib/self-rating";
import { getRole } from "@/lib/role-server";
import { ReportPdfButton } from "@/components/ReportPdfButton";
import { GAZE_IMPORTANCE_LABEL, GAZE_WEIGHT } from "@/lib/scenarios/gaze-importance";

const NOT_MEASURED = "ölçülmedi";
const WPM_TEXT = { yavas: "yavaş", ideal: "ideal", hizli: "hızlı" } as const;
const ACTION_TEXT = { goruntuleme: "görüntüledi", indirme: "transkripti indirdi", onay: "onayladı", silme: "sildi", asistan: "eğitmen asistanını çalıştırdı" } as const;

export default async function ReportPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const rec = await loadSessionRecord(sessionId);
  const viewer = await getViewer();
  // Başkasının karnesi "yok" gibi görünür (var olduğu da sızmasın).
  if (!rec || !canView(viewer, sessionId, rec.owner)) notFound();
  const session = rec.session;
  const isDemo = sessionId === DEMO_SESSION_ID;
  logAccess(session.id, actorLabel(viewer, rec.owner), "goruntuleme");
  const access = isDemo ? [] : accessLog(session.id, 10);
  const scenario = getScenario(session.scenarioId);
  const { metrics: m, evaluation: ev } = session;
  const evaluation = { ...ev, ...(session.instructor?.edits ?? {}) };
  const measured = m.measured;
  const sysScore = systemScore(evaluation, m);
  const { role } = await getRole();
  const askSurvey = sysScore !== null && role !== "egitmen";
  const topFiller = Object.entries(m.fillers.byWord).sort((a, b) => b[1] - a[1])[0];
  const markers = [
    ...(m.interruptions?.items.map((i) => ({ t: i.at, label: "araya girme" })) ?? []),
    ...(m.longPauses.items.map((p) => ({ t: p.at, label: "uzun duraklama" })) ?? []).slice(0, 2),
  ];

  // Göz temasının önemi senaryoya göre: telefonda sayılmaz, sofra/pazarlıkta uyarı rengi verilmez.
  const gazeImp = m.gaze?.importance ?? "normal";
  const gazeLow = !!m.gaze && GAZE_WEIGHT[gazeImp] >= 1 && m.gaze.atCameraRatio < THRESHOLDS.gazeWarnBelow;
  const gazeTile = (
    <MetricTile
      value={m.gaze && gazeImp !== "yok" ? `%${Math.round(m.gaze.atCameraRatio * 100)}` : "—"}
      label={!m.gaze ? `göz teması · ${NOT_MEASURED}` : `göz teması · ${gazeLow ? "konuşurken kameraya daha sık bakın" : GAZE_IMPORTANCE_LABEL[gazeImp]}`}
      tone={gazeLow ? "coral" : "petrol"}
      testId="tile-gaze"
    />
  );

  return (
    <>
      <TopBar>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800" data-testid="no-unsupported-badge">✓ Kanıtsız puan yok</span>
        {session.instructor?.approved ? (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-900" data-testid="approved-badge">
            {session.instructor.by ? `${session.instructor.by} onayladı` : "Eğitmen onaylı"}
          </span>
        ) : role === "egitmen" ? (
          <Link href={`/instructor/${session.id}`} className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900" data-testid="review-link">İncele ve onayla</Link>
        ) : (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800" data-testid="pending-badge">Eğitmen onayı bekliyor</span>
        )}
      </TopBar>

      <main className="mx-auto box-content max-w-page px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold tracking-tight" data-testid="report-title">Karne · {scenario?.title ?? session.scenarioId}</h1>
          <div className="flex flex-wrap items-center gap-2">
          <ReportPdfButton sessionId={session.id} gated={askSurvey} />
          <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
          <div className="flex flex-wrap items-center gap-2" data-testid="transcript-download">
            <span className="mr-1 text-sm text-muted">Transkripti indir</span>
            {(["pdf", "docx", "txt"] as const).map((f) => (
              <a key={f} href={`/api/sessions/${session.id}/transcript?format=${f}`} download className="btn-outline gap-2" data-testid={`download-${f}`}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
                </svg>
                {f === "pdf" ? "PDF" : f === "docx" ? "Word" : "Metin"}
              </a>
            ))}
          </div>
          </div>
        </div>
        {!measured && <p className="mt-2 text-sm text-muted">Yazılı mod: zamana dayalı metrikler ölçülmedi.</p>}
        {m.approximate && <p className="mt-2 text-sm text-amber-800">Zaman metrikleri yaklaşık (tur bazında) hesaplandı.</p>}

        {askSurvey && (
          <div className="mt-6">
            <SelfRating sessionId={session.id} system={sysScore} />
          </div>
        )}

        {/* Kullanıcı önce kendi hissini verir, karnenin ayrıntıları sonra açılır. Eğitmen beklemeden görür. */}
        <SurveyGate sessionId={session.id} enabled={askSurvey}>
        <ReportHighlights evaluation={evaluation} scenarioId={session.scenarioId} metrics={m} />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="flex flex-col gap-6">
            {evaluation.spikes ? (
              <>
                <div className="grid grid-cols-3 gap-4">
                  <MetricTile big value={`${countDoneSteps(evaluation.spikes)}/6`} label="SPIKES adımı tamam" testId="tile-spikes" />
                  <MetricTile big tone="coral" value={measured ? String(m.interruptions?.count ?? 0) : "—"} label={measured ? "araya girme" : `araya girme · ${NOT_MEASURED}`} testId="tile-interruptions" />
                  <MetricTile
                    big
                    value={measured && m.silenceTolerance?.afterEmotionalTurns.length ? `${fmtSec(m.silenceTolerance.avgSec)} sn` : "—"}
                    label={measured ? `ağladıktan sonra bekleme (hedef ≥ ${THRESHOLDS.silence.rushedBelowSec} sn)` : `sessizliğe dayanma · ${NOT_MEASURED}`}
                    testId="tile-silence"
                  />
                </div>
                <ReportSpikes steps={evaluation.spikes} />
              </>
            ) : evaluation.sales ? (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <MetricTile big value={`${countDoneSteps(evaluation.sales)}/5`} label="satış adımı tamam" testId="tile-sales" />
                  <MetricTile big tone="coral" value={measured ? String(m.interruptions?.count ?? 0) : "—"} label={measured ? "müşterinin sözünü kesme" : `araya girme · ${NOT_MEASURED}`} testId="tile-interruptions" />
                </div>
                <ReportSales steps={evaluation.sales} />
              </>
            ) : (
              <ReportStage evaluation={evaluation} />
            )}
            <div className="card p-5">
              <h2 className="font-bold">Özet</h2>
              <p className="mt-2">{evaluation.summary}</p>
              {evaluation.strengths.length > 0 && (
                <ul className="mt-3 list-inside list-disc text-sm text-muted">
                  {evaluation.strengths.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              )}
            </div>
            {ev.review && <EvidenceReview review={ev.review} />}
          </div>

          <div className="flex flex-col gap-6">
            {m.moodCurve.length > 0 && <EmotionLine title="Duygu eğrisi" points={m.moodCurve} markers={markers} height={150} characterName={scenario?.character?.name} />}
            <div className="grid grid-cols-3 gap-4">
              <MetricTile
                value={measured ? String(m.wpm) : "—"}
                label={measured ? `kelime/dk · ${WPM_TEXT[wpmLabel(m.wpm, THRESHOLDS.wpm[session.mode])]}` : `kelime/dk · ${NOT_MEASURED}`}
                testId="tile-wpm"
              />
              <MetricTile
                tone={m.fillers.perMin > THRESHOLDS.fillersPerMinHigh ? "coral" : "petrol"}
                value={measured ? fmtSec(m.fillers.perMin) : String(m.fillers.total)}
                label={`${measured ? "dolgu/dk" : "dolgu (toplam)"}${topFiller ? ` · “${topFiller[0]}” ${topFiller[1]}` : ""}`}
                testId="tile-fillers"
              />
              {session.mode === "zor-konusma" ? (
                <MetricTile tone={(m.jargon?.length ?? 0) > 0 ? "coral" : "petrol"} value={String(m.jargon?.length ?? 0)} label="tıbbi jargon" testId="tile-jargon" />
              ) : session.mode === "satis" ? (
                <MetricTile value={measured ? String(m.longPauses.count) : "—"} label={measured ? "uzun duraklama (> 2 sn)" : `uzun duraklama · ${NOT_MEASURED}`} testId="tile-pauses" />
              ) : (
                <MetricTile
                  value={m.monotony ? m.monotony.label.replace("canli", "canlı") : "—"}
                  label={m.monotony ? `ton · ${fmtSec(m.monotony.semitoneStd)} semiton` : `ton · ${NOT_MEASURED}`}
                  testId="tile-monotony"
                />
              )}
            </div>
            {session.mode === "sahne" && (
              <div className="grid grid-cols-2 gap-4">
                <MetricTile value={measured ? String(m.longPauses.count) : "—"} label={measured ? "uzun duraklama (> 2 sn)" : `uzun duraklama · ${NOT_MEASURED}`} />
                {gazeTile}
              </div>
            )}
            {session.mode !== "sahne" && gazeTile}
            {measured && <FillerTimeline at={m.fillers.at} durationSec={Math.max(m.speakingTimeSec, ...m.moodCurve.map((p) => p.t))} byWord={m.fillers.byWord} />}
            {evaluation.jargonReview && evaluation.jargonReview.length > 0 && (
              <div className="card p-5">
                <h2 className="font-bold">Jargon yerine</h2>
                <ul className="mt-2 text-sm">
                  {evaluation.jargonReview.map((j, i) => <li key={i}><b>{j.term}</b> → {j.plainAlternative}</li>)}
                </ul>
              </div>
            )}
            {/* Eski karnelerde bu ölçüm kayıtlı değil: konuşma metninden burada hesaplanır. */}
            <TurkishStyleCard
              plaza={m.plaza ?? computePlaza(session.dialogue)}
              address={m.address ?? computeAddress(session.dialogue, {
                name: scenario?.character?.name ?? scenario?.interviewer?.name ?? "",
                honorific: scenario?.counterpartId === "erkek" ? "Bey" : scenario?.counterpartId === "kadin" ? "Hanım" : undefined,
              })}
              courtesy={m.courtesy ?? computeCourtesy(session.dialogue, scenario ? { context: contextOf(scenario), occasion: occasionOf(scenario) } : {})}
            />
            <SuggestionCard suggestions={evaluation.suggestions} />
          </div>
        </div>

        <ReportTranscript
          sessionId={session.id}
          dialogue={session.dialogue}
          segments={session.inputMode === "voice" ? userSegments(session.dialogue, session.words ?? []) : []}
          characterName={scenario?.character?.name ?? scenario?.interviewer?.name ?? "Mülakatçı"}
        />
        </SurveyGate>
        {!isDemo && (
          <section className="card mt-8 p-5 text-sm" data-testid="privacy-panel">
            <h2 className="font-bold">Bu karnenin verileri</h2>
            <p className="mt-1 text-muted">
              Şifreli olarak kurumun sunucusundaki veritabanında saklanıyor; {rec.expiresAt ? `${new Date(rec.expiresAt).toLocaleDateString("tr-TR", { dateStyle: "long" })} tarihinde kendiliğinden silinecek.` : null}
              Yalnızca sahibi ve eğitmen görebilir.
            </p>
            {access.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-muted">Erişim kaydı (son {access.length})</summary>
                <ul className="mt-2 flex flex-col gap-1 text-muted" data-testid="access-log">
                  {access.map((a, i) => (
                    <li key={i}>
                      {new Date(a.at).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })} · {a.actor === "sahibi" ? "Siz" : a.actor.startsWith("egitmen:") ? `Eğitmen ${a.actor.slice(8)}` : "Bilinmeyen"} · {ACTION_TEXT[a.action]}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <div className="mt-4">
              <DeleteDataButton kind="session" sessionId={session.id} after={viewer.role === "egitmen" ? "/egitmen" : "/karneler"} />
            </div>
          </section>
        )}
        {/* Karne okunduktan sonra: aynı senaryoyu yeniden dene ya da ana sayfaya dön. */}
        <section className="card mt-8 flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:justify-between sm:text-left" data-testid="report-next">
          <div>
            <h2 className="font-bold">Sırada ne var?</h2>
            <p className="mt-1 text-sm text-muted">Karneyi PDF olarak saklayabilir, önerileri uygulayarak aynı senaryoyu yeniden deneyebilir ya da başka bir senaryo seçebilirsiniz.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <ReportPdfButton sessionId={session.id} gated={askSurvey} variant="outline" />
            <Link href={`/case/${session.scenarioId}`} className="btn-primary px-5 py-2" data-testid="report-retry">Tekrar dene</Link>
            <Link href="/" className="btn-outline px-5 py-2" data-testid="report-home">Ana sayfaya dön</Link>
          </div>
        </section>
        <p className="mt-6 text-center text-xs text-muted">Bu bir eğitim aracıdır; son değerlendirme eğitmene aittir.</p>
      </main>
    </>
  );
}
