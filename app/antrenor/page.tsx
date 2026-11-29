import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { TrainerPlanView } from "@/components/TrainerPlanView";
import { getViewer } from "@/lib/privacy/viewer-server";
import { activeConsent } from "@/lib/privacy/consent";
import { loadOwnerSessions } from "@/lib/storage";
import { allScenarios } from "@/lib/scenarios";
import { computeStats, deterministicPlan, type StepStat, type TrainerStats } from "@/lib/agents/trainer-core";
import { serverConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

const FRAMEWORK_LABEL: Record<string, string> = { SPIKES: "Zor Konuşma · SPIKES", SATIS: "Satış görüşmesi", STAR: "Mülakat · STAR", SUNUM: "Kendini tanıtma" };
const TREND_LABEL = { yukseliyor: "Yükseliyor", dusuyor: "Düşüyor", sabit: "Sabit" } as const;

/** Puan çizgisi (1–5): kendini çizerek gelir. */
function ScoreLine({ scores }: { scores: TrainerStats["scores"] }) {
  if (scores.length < 2) return <p className="text-sm text-muted">Gelişim çizgisi için en az iki puanlı prova gerekiyor.</p>;
  const W = 600, H = 140, P = 14;
  const pts = scores.map((s, i) => [P + (i * (W - 2 * P)) / (scores.length - 1), H - P - ((s.score - 1) / 4) * (H - 2 * P)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const len = pts.slice(1).reduce((a, [x, y], i) => a + Math.hypot(x - pts[i]![0], y - pts[i]![1]), 0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-36 w-full" role="img" aria-label={`Puanlar: ${scores.map((s) => s.score).join(", ")}`} data-testid="trainer-scoreline">
      {[1, 2, 3, 4, 5].map((v) => {
        const y = H - P - ((v - 1) / 4) * (H - 2 * P);
        return <line key={v} x1={P} x2={W - P} y1={y} y2={y} stroke="currentColor" strokeOpacity={0.08} />;
      })}
      <path d={d} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="draw-line" style={{ "--len": Math.ceil(len) } as React.CSSProperties} />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={4} className="reveal fill-fg" style={{ "--i": i } as React.CSSProperties}>
          <title>{`${new Date(scores[i]!.at).toLocaleDateString("tr-TR")}: ${scores[i]!.score}/5`}</title>
        </circle>
      ))}
    </svg>
  );
}

function StepBars({ steps }: { steps: StepStat[] }) {
  const groups = [...new Set(steps.map((s) => s.framework))];
  let i = 0;
  return (
    <div className="flex flex-col gap-6" data-testid="trainer-steps">
      {groups.map((g) => (
        <div key={g}>
          <h3 className="text-sm font-semibold text-muted">{FRAMEWORK_LABEL[g] ?? g}</h3>
          <ul className="mt-3 flex flex-col gap-3">
            {steps.filter((s) => s.framework === g).map((s) => (
              <li key={s.key} className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-3 text-sm" data-testid="trainer-step" data-weak={s.rate < 0.75 ? "1" : "0"}>
                <span className="truncate" title={s.label}>{s.label}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-fg/10" title={`${s.done} yapıldı · ${s.partial} kısmen · ${s.missed} yapılmadı`}>
                  <span className={`bar-grow block h-full rounded-full ${s.rate < 0.75 ? "bg-fg/45" : "bg-fg"}`} style={{ width: `${Math.max(4, s.rate * 100)}%`, "--i": i++ } as React.CSSProperties} />
                </span>
                <span className="text-right font-semibold tabular-nums">%{Math.round(s.rate * 100)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Kişisel antrenör: bu cihazdaki karnelerden örüntüler ve çalışma planı. */
export default async function AntrenorPage() {
  const viewer = await getViewer();
  const scenarios = allScenarios();
  const stats = computeStats(await loadOwnerSessions(viewer.owner));
  const plan = deterministicPlan(stats, scenarios);
  const canAsk = stats.sessionCount > 0 && !!activeConsent(viewer.owner) && serverConfig.agentEnabled("trainer");
  const titles = Object.fromEntries(scenarios.map((s) => [s.id, s.title]));

  return (
    <>
      <TopBar />
      <main className="mx-auto box-content max-w-page px-6 pb-24 pt-12">
        <span className="reveal chip text-muted" style={{ "--i": 0 } as React.CSSProperties}>
          <span className="h-1.5 w-1.5 rounded-full bg-fg" />
          Kişisel antrenör
        </span>
        <h1 className="reveal text-shine mt-5 text-4xl font-semibold tracking-tight md:text-5xl" style={{ "--i": 1 } as React.CSSProperties}>Nerede güçlüsünüz, neyi çalışmalısınız?</h1>
        <p className="reveal mt-3 max-w-2xl text-muted" style={{ "--i": 2 } as React.CSSProperties}>
          Antrenör bu cihazda yaptığınız provaların karnelerini birlikte okur. Yapay zekâya yalnızca toplu sayılar gider;
          konuşmalarınızın metni gönderilmez.
        </p>

        {stats.sessionCount === 0 ? (
          <section className="reveal card mt-10 p-8 text-center" style={{ "--i": 3 } as React.CSSProperties} data-testid="trainer-empty">
            <h2 className="text-2xl font-semibold">Henüz karne yok</h2>
            <p className="mx-auto mt-2 max-w-md text-muted">İlk provanızı tamamlayın; antrenörünüz güçlü ve gelişmesi gereken yönlerinizi burada gösterecek.</p>
            <Link href={plan.nextScenarioId ? `/case/${plan.nextScenarioId}` : "/"} className="btn-primary mt-6">İlk provaya başla</Link>
          </section>
        ) : (
          <>
            <div className="mt-10 grid gap-3 sm:grid-cols-3">
              {[
                { v: String(stats.sessionCount), l: "Prova", id: "trainer-count" },
                { v: stats.avgScore !== null ? `${stats.avgScore.toLocaleString("tr-TR")}/5` : "—", l: "Ortalama puan", id: "trainer-avg" },
                { v: stats.trend ? TREND_LABEL[stats.trend] : "—", l: stats.trend ? "Puan eğilimi" : "Eğilim için en az 4 prova", id: "trainer-trend" },
              ].map((t, i) => (
                <div key={t.id} className="reveal card p-5" style={{ "--i": 3 + i } as React.CSSProperties} data-testid={t.id}>
                  <p className="text-3xl font-extrabold tracking-tight">{t.v}</p>
                  <p className="mt-2 text-sm text-muted">{t.l}</p>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <TrainerPlanView initial={plan} canAsk={canAsk} nextTitle={titles} />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <section className="reveal card p-6" style={{ "--i": 7 } as React.CSSProperties}>
                <h2 className="font-semibold">Adım adım başarı</h2>
                <p className="mt-1 text-sm text-muted">Yapıldı tam, kısmen yarım puan sayılır. Kanıtı doğrulanamayan adım yapılmamış sayılır.</p>
                <div className="mt-5"><StepBars steps={stats.steps} /></div>
              </section>
              <section className="reveal card flex flex-col gap-5 p-6" style={{ "--i": 8 } as React.CSSProperties}>
                <div>
                  <h2 className="font-semibold">Puan gelişimi</h2>
                  <p className="mt-1 text-sm text-muted">Eskiden yeniye karne puanlarınız (1–5).</p>
                  <div className="mt-4"><ScoreLine scores={stats.scores} /></div>
                </div>
                {stats.voice && (
                  <div data-testid="trainer-voice">
                    <h2 className="font-semibold">Sesiniz</h2>
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <div className="glass rounded-2xl p-4"><dt className="text-muted">Konuşma hızı</dt><dd className="mt-1 text-xl font-bold">{stats.voice.avgWpm} kel/dk</dd></div>
                      <div className="glass rounded-2xl p-4"><dt className="text-muted">Dolgu kelimesi</dt><dd className="mt-1 text-xl font-bold">{stats.voice.avgFillersPerMin.toLocaleString("tr-TR")}/dk</dd></div>
                      <div className="glass rounded-2xl p-4"><dt className="text-muted">Uzun duraklama</dt><dd className="mt-1 text-xl font-bold">{stats.voice.avgLongPauses.toLocaleString("tr-TR")}/prova</dd></div>
                      <div className="glass rounded-2xl p-4"><dt className="text-muted">Jargon</dt><dd className="mt-1 text-xl font-bold">{stats.voice.jargonTotal}</dd></div>
                    </dl>
                    <p className="mt-2 text-xs text-muted">{stats.voice.sessions} ölçümlü sesli provanın ortalaması.</p>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </>
  );
}
