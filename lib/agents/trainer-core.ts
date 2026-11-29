// Kişisel antrenör — deterministik çekirdek: karnelerden istatistik, zayıf adımlar, önerilen senaryo, yedek plan.
// Dil modeline YALNIZCA bu toplu istatistikler gider; konuşma metni, alıntı ya da kişisel veri gitmez.
// (Bu dosya LLM istemcisini içe aktarmaz: mock sağlayıcı da yedek planı buradan üretir.)
import type { Evaluation, Framework, Mode, Scenario, Session, StepStatus } from "@/lib/types";
import { SALES_LABELS, SPIKES_LABELS } from "@/lib/types";
import { isUnsupported } from "@/lib/evidence";
import { systemScore } from "@/lib/self-rating";

export interface StepStat {
  framework: Framework;
  key: string;
  label: string;
  /** Bu adımın değerlendirildiği prova sayısı. */
  total: number;
  done: number;
  partial: number;
  missed: number;
  /** 0–1: yapıldı = 1, kısmen = 0,5, yapılmadı/kanıtsız = 0. */
  rate: number;
}

export interface TrainerStats {
  sessionCount: number;
  byMode: Record<Mode, number>;
  /** Temel senaryo kimliği → prova sayısı ("zk-kritik-baba~erkek" → "zk-kritik-baba"). */
  byScenario: Record<string, number>;
  /** Eskiden yeniye sistem puanları (1–5). */
  scores: { at: string; score: number }[];
  avgScore: number | null;
  /** İlk yarı ile son yarı ortalaması karşılaştırması (en az 4 puanlı prova). */
  trend: "yukseliyor" | "dusuyor" | "sabit" | null;
  /** Zayıftan güçlüye. */
  steps: StepStat[];
  /** Yalnızca ölçümlü sesli provalar. */
  voice: { sessions: number; avgWpm: number; avgFillersPerMin: number; avgLongPauses: number; jargonTotal: number } | null;
  lastAt: string | null;
}

export interface TrainerFocus { title: string; why: string; drill: string }
export interface TrainerPlan {
  headline: string;
  focus: TrainerFocus[];
  encouragement: string;
  nextScenarioId: string | null;
  nextReason: string;
  source: "ajan" | "kural";
}

const POINTS: Record<StepStatus, number> = { yapildi: 1, kismen: 0.5, yapilmadi: 0 };
const STAR_LABELS: Record<string, string> = { S: "Durum (STAR)", T: "Görev (STAR)", A: "Eylem (STAR)", R: "Sonuç (STAR)" };
const STRUCTURE_LABELS: Record<string, string> = { intro: "Giriş", body: "Gelişme", conclusion: "Sonuç", answeredQuestion: "Soruyu cevaplama" };

export const baseScenarioId = (id: string) => id.split("~")[0]!;

/** Eğitmen düzeltmeleri karnenin üstüne yazılır (eğitmenin dediği geçerli). */
function effectiveEvaluation(s: Session): Evaluation | null {
  if (!s.evaluation) return null;
  return { ...s.evaluation, ...(s.instructor?.edits ?? {}) } as Evaluation;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function computeStats(sessions: Session[]): TrainerStats {
  const sorted = [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const byMode: Record<Mode, number> = { "zor-konusma": 0, sahne: 0, satis: 0 };
  const byScenario: Record<string, number> = {};
  const scores: { at: string; score: number }[] = [];
  const acc = new Map<string, StepStat>();
  const add = (framework: Framework, key: string, label: string, status: StepStatus) => {
    const id = `${framework}/${key}`;
    const st = acc.get(id) ?? { framework, key, label, total: 0, done: 0, partial: 0, missed: 0, rate: 0 };
    st.total++;
    if (status === "yapildi") st.done++;
    else if (status === "kismen") st.partial++;
    else st.missed++;
    acc.set(id, st);
  };
  const voiceRows: { wpm: number; fpm: number; pauses: number; jargon: number }[] = [];

  for (const s of sorted) {
    byMode[s.mode] = (byMode[s.mode] ?? 0) + 1;
    const base = baseScenarioId(s.scenarioId);
    byScenario[base] = (byScenario[base] ?? 0) + 1;
    const ev = effectiveEvaluation(s);
    if (ev) {
      const score = systemScore(ev, s.metrics);
      if (score !== null) scores.push({ at: s.createdAt, score });
      // Kanıtı doğrulanamayan adım yapılmamış sayılır (karnedeki puanla aynı kural).
      ev.spikes?.forEach((st) => add("SPIKES", st.key, SPIKES_LABELS[st.key] ?? st.label, isUnsupported(st) ? "yapilmadi" : st.status));
      ev.sales?.forEach((st) => add("SATIS", st.key, SALES_LABELS[st.key] ?? st.label, isUnsupported(st) ? "yapilmadi" : st.status));
      ev.star?.forEach((st) => add("STAR", st.key, STAR_LABELS[st.key] ?? st.key, isUnsupported(st) ? "yapilmadi" : st.present));
      if (ev.structure && ev.framework === "SUNUM") {
        add("SUNUM", "intro", STRUCTURE_LABELS.intro!, ev.structure.intro);
        add("SUNUM", "body", STRUCTURE_LABELS.body!, ev.structure.body);
        add("SUNUM", "conclusion", STRUCTURE_LABELS.conclusion!, ev.structure.conclusion);
        add("SUNUM", "answeredQuestion", STRUCTURE_LABELS.answeredQuestion!, ev.structure.answeredQuestion ? "yapildi" : "yapilmadi");
      }
    }
    const m = s.metrics;
    if (s.inputMode === "voice" && m?.measured && m.speakingTimeSec > 0) {
      voiceRows.push({ wpm: m.wpm, fpm: m.fillers?.perMin ?? 0, pauses: m.longPauses?.count ?? 0, jargon: m.jargon?.length ?? 0 });
    }
  }

  const steps = [...acc.values()]
    .map((st) => ({ ...st, rate: r1(((st.done * POINTS.yapildi + st.partial * POINTS.kismen) / st.total)) }))
    .sort((a, b) => a.rate - b.rate || b.total - a.total || a.key.localeCompare(b.key));

  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  let trend: TrainerStats["trend"] = null;
  if (scores.length >= 4) {
    const half = Math.floor(scores.length / 2);
    const d = avg(scores.slice(-half).map((x) => x.score)) - avg(scores.slice(0, half).map((x) => x.score));
    trend = d >= 0.5 ? "yukseliyor" : d <= -0.5 ? "dusuyor" : "sabit";
  }

  return {
    sessionCount: sorted.length,
    byMode,
    byScenario,
    scores,
    avgScore: scores.length ? r1(avg(scores.map((x) => x.score))) : null,
    trend,
    steps,
    voice: voiceRows.length
      ? {
          sessions: voiceRows.length,
          avgWpm: Math.round(avg(voiceRows.map((v) => v.wpm))),
          avgFillersPerMin: r1(avg(voiceRows.map((v) => v.fpm))),
          avgLongPauses: r1(avg(voiceRows.map((v) => v.pauses))),
          jargonTotal: voiceRows.reduce((a, v) => a + v.jargon, 0),
        }
      : null,
    lastAt: sorted.at(-1)?.createdAt ?? null,
  };
}

/** Geliştirilmesi gereken adımlar: en az bir kez değerlendirilmiş ve başarı oranı %75'in altında. */
export function weakSteps(stats: TrainerStats, max = 3): StepStat[] {
  return stats.steps.filter((s) => s.rate < 0.75).slice(0, max);
}

/**
 * Sıradaki senaryo: en zayıf adımın çerçevesindeki senaryolardan en az prova edileni; eşitlikte ortalama puan
 * yüksekse daha zor olanı, düşükse daha sakin olanı. Hiç prova yoksa ilk senaryo.
 */
export function recommendScenario(stats: TrainerStats, scenarios: Scenario[]): Scenario | null {
  if (scenarios.length === 0) return null;
  const weak = weakSteps(stats, 1)[0];
  const pool = weak ? scenarios.filter((s) => s.framework === weak.framework) : [];
  const candidates = pool.length ? pool : scenarios;
  const level = { sakin: 0, endiseli: 1, ofkeli: 2 } as const;
  const wantHard = (stats.avgScore ?? 0) >= 3.5;
  return [...candidates].sort((a, b) => {
    const pa = stats.byScenario[a.id] ?? 0, pb = stats.byScenario[b.id] ?? 0;
    if (pa !== pb) return pa - pb;
    return wantHard ? level[b.difficulty] - level[a.difficulty] : level[a.difficulty] - level[b.difficulty];
  })[0]!;
}

/** Adıma özel kısa alıştırmalar (yedek plan ve ajana örnek). */
const DRILLS: Record<string, { why: string; drill: string }> = {
  "SPIKES/S1": { why: "Kötü haber konuşmasının tonu ilk cümlelerde belirlenir.", drill: "Kendinizi adınız ve görevinizle tanıtın, oturmayı önerin ve konuşmaya uygun olup olmadığını sorun." },
  "SPIKES/P": { why: "Karşınızdakinin ne bildiğini öğrenmeden anlatırsanız ya tekrar edersiniz ya da onu şoka sokarsınız.", drill: "Bilgi vermeden önce \"Şu ana kadar size neler anlatıldı?\" diye sorun ve cevabı dinleyin." },
  "SPIKES/I": { why: "Ne kadar bilgi istediğini sormak kontrolü karşınızdakine verir.", drill: "\"Durumu ayrıntılı anlatmamı ister misiniz?\" gibi bir izin cümlesi kurun." },
  "SPIKES/K": { why: "Bilgi sade, parça parça ve uyarı cümlesiyle verilmezse anlaşılmaz.", drill: "Önce bir uyarı cümlesi söyleyin (\"Maalesef iyi haberlerim yok\"), sonra tıbbi terim kullanmadan kısa cümlelerle anlatın." },
  "SPIKES/E": { why: "Duyguyu karşılamadan bilgiye devam etmek güveni zedeler.", drill: "Karşınızdaki duygusunu gösterdiğinde 3 saniye susun, duyguyu adlandırın: \"Bunu duymak çok zor olmalı.\"" },
  "SPIKES/S2": { why: "Plan olmadan biten konuşma belirsizlik ve kaygı bırakır.", drill: "Konuşmayı iki cümlelik bir özet, somut bir sonraki adım ve \"Aklınıza takılan bir şey var mı?\" ile kapatın." },
  "SATIS/ACILIS": { why: "Gündemi belirlemeyen görüşme dağılır.", drill: "Zaman ayırdığı için teşekkür edin, görüşmenin amacını ve süresini tek cümleyle söyleyin." },
  "SATIS/IHTIYAC": { why: "İhtiyacı keşfetmeden yapılan sunum ilgisiz kalır.", drill: "Ürünü anlatmadan önce en az üç açık uçlu soru sorun: \"En çok nerede zorlanıyorsunuz?\"" },
  "SATIS/DEGER": { why: "Özellik değil, müşterinin derdine çözüm satın alınır.", drill: "Her özelliği müşterinin söylediği bir ihtiyaca \"…dediniz, bu yüzden…\" kalıbıyla bağlayın." },
  "SATIS/ITIRAZ": { why: "Karşılanmayan itiraz kararı erteletir.", drill: "İtirazı önce kabul edin (\"Haklı bir endişe\"), soruyla netleştirin, sonra kanıt ya da referansla cevaplayın." },
  "SATIS/KAPANIS": { why: "Somut sonraki adım olmadan satış ilerlemez.", drill: "Görüşmeyi tarihi belli bir sonraki adım önererek kapatın: pilot, demo ya da toplantı." },
  "STAR/S": { why: "Bağlam olmadan hikâye anlaşılmaz.", drill: "Hikâyeye zaman, yer ve kişilerle iki cümlelik bir durum anlatımıyla başlayın." },
  "STAR/T": { why: "Görevinizi söylemezseniz katkınız görünmez.", drill: "\"Benim sorumluluğum…\" diye başlayan tek bir cümle kurun." },
  "STAR/A": { why: "Mülakatçı sizin ne yaptığınızı duymak ister.", drill: "\"Biz\" yerine \"ben\" diyerek attığınız üç somut adımı sıralayın." },
  "STAR/R": { why: "Sonuçsuz hikâye etkisiz kalır.", drill: "Sonucu mümkünse bir sayıyla ve öğrendiğiniz bir şeyle bitirin." },
  "SUNUM/intro": { why: "İlk 20 saniye dikkati belirler.", drill: "Kendinizi tek cümlede özetleyen bir açılış hazırlayın." },
  "SUNUM/body": { why: "Dağınık anlatım akılda kalmaz.", drill: "Anlatımınızı en fazla üç ana noktaya bölün ve her birine bir örnek ekleyin." },
  "SUNUM/conclusion": { why: "Güçlü kapanış akılda kalan son izlenimdir.", drill: "Sözünüzü ana mesajı tekrar eden tek bir cümleyle bitirin." },
  "SUNUM/answeredQuestion": { why: "Soruyu cevaplamamak hazırlıksız görünür.", drill: "Cevabınızın ilk cümlesinde sorunun kendisine doğrudan cevap verin." },
};

export function drillFor(step: Pick<StepStat, "framework" | "key">): { why: string; drill: string } {
  return DRILLS[`${step.framework}/${step.key}`] ?? { why: "Bu adım provalarınızda düzenli olarak eksik kalıyor.", drill: "Bir sonraki provada bu adımı bilinçli olarak uygulamayı hedefleyin." };
}

/** Dil modeli kullanılamadığında (kapalı, zaman aşımı, rıza yok) gösterilen kurala dayalı plan. */
export function deterministicPlan(stats: TrainerStats, scenarios: Scenario[]): TrainerPlan {
  const next = recommendScenario(stats, scenarios);
  if (stats.sessionCount === 0) {
    return {
      headline: "İlk provanızı yapın, antrenörünüz size özel bir plan hazırlasın.",
      focus: [],
      encouragement: "Her prova, bir sonrakini daha kolay yapar.",
      nextScenarioId: next?.id ?? null,
      nextReason: "Başlamak için iyi bir senaryo.",
      source: "kural",
    };
  }
  const weak = weakSteps(stats);
  const focus: TrainerFocus[] = weak.map((s) => ({ title: s.label, ...drillFor(s) }));
  if (stats.voice && stats.voice.avgFillersPerMin >= 4 && focus.length < 3) {
    focus.push({ title: "Dolgu kelimeleri", why: `Dakikada ortalama ${stats.voice.avgFillersPerMin} dolgu kelimesi kullanıyorsunuz.`, drill: "\"Şey\", \"yani\" demek yerine kısa bir sessizlik bırakın; sessizlik düşünceli görünür." });
  }
  if (stats.voice && stats.voice.avgWpm > 170 && focus.length < 3) {
    focus.push({ title: "Konuşma hızı", why: `Dakikada ortalama ${stats.voice.avgWpm} kelimeyle hızlı konuşuyorsunuz.`, drill: "Önemli cümlelerden sonra bir nefes durun; hedef dakikada 120–150 kelime." });
  }
  const best = [...stats.steps].reverse().find((s) => s.rate >= 0.75);
  return {
    headline: weak.length
      ? `Öncelik: ${weak[0]!.label.toLocaleLowerCase("tr-TR")}. ${stats.sessionCount} provanızda bu adım en çok eksik kalan adım oldu.`
      : `${stats.sessionCount} provada adımların çoğunu uyguladınız; şimdi daha zor bir senaryoyla sınayın.`,
    focus,
    encouragement: best
      ? `${best.label} adımında başarılısınız; bu güçlü yanınızı koruyun.`
      : stats.trend === "yukseliyor" ? "Puanlarınız yükseliyor, böyle devam edin." : "Düzenli prova en hızlı gelişme yoludur.",
    nextScenarioId: next?.id ?? null,
    nextReason: weak.length && next ? `${weak[0]!.label} adımını çalışmak için uygun bir senaryo.` : "Kendinizi yeni bir durumda sınamak için.",
    source: "kural",
  };
}
