// Deterministik mock LLM: internetsiz testler, E2E ve DEMO_REPLAY için.
// Karakter: basit anahtar kelime kuralları. Değerlendirici: kullanıcı cümlelerinden GERÇEK alıntı yapar.
import type { CharacterTurn, DialogueLine, Emotion, Evaluation, SalesKey, Scenario, SpikesKey, StepStatus } from "@/lib/types";
import { SALES_LABELS, SPIKES_LABELS } from "@/lib/types";
import { findJargonInSentence } from "@/lib/metrics/jargon";
import { normalizeTr, splitSentences } from "@/lib/metrics/normalize";
import type { LLMProvider } from "./client";
import type { DirectorHint } from "@/lib/agents/director";
import type { VerifierHint } from "@/lib/agents/verifier";
import type { TrainerHint } from "@/lib/agents/trainer";
import { mockInterviewDraft, type InterviewHint, type LearnerHint, type ScenarioHint } from "@/lib/agents/scenario";
import type { CoachHintReq } from "@/lib/agents/coach";
import type { AssistHint } from "@/lib/agents/assistant";
import { mockCvPlan, type CvHint } from "@/lib/cv/agent";
import { mockAssist, mockCoach, mockDirection, mockLearnerLine, mockScenarioDraft } from "@/lib/agents/mock";
import { deterministicPlan } from "@/lib/agents/trainer-core";

export interface CharacterHint { kind: "character"; scenario: Scenario; userText: string; prevMood: number; turnIndex: number }
export interface EvaluatorHint { kind: "evaluator"; scenario: Scenario; dialogue: DialogueLine[] }

const EMPATHY = ["zor olmalı", "çok zor", "anlıyorum", "yanınızdayım", "buradayım", "üzgünüm", "haklısınız"];
const BAD_NEWS = ["kötüleşti", "makine", "nefes alamadı","yoğun bakım", "ertelendi", "kritik", "üzücü"];
const CLOSING = ["görüşecek", "sorunuz var mı", "aklınıza takılan", "planımız", "ayarlıyorum"];

const has = (text: string, list: string[]) => list.some((k) => normalizeTr(text).includes(normalizeTr(k)));

export function mockCharacterTurn(h: CharacterHint): CharacterTurn {
  const { scenario, userText, prevMood, turnIndex } = h;
  if (scenario.mode === "sahne") {
    const text = turnIndex === 0 ? (scenario.followUps?.[0] ?? scenario.followUp ?? "Peki sonuç ne oldu?") : "Teşekkür ederim, bu kadar yeterli.";
    return { emotion: "sakin", intensity: 0.2, mood: 70, clip: null, text, end: turnIndex >= 1 };
  }
  if (scenario.mode === "satis") return mockSalesTurn(userText, prevMood, turnIndex);
  let emotion: Emotion = "endiseli";
  let delta = 0;
  let text = "Babamın durumu nasıl? Lütfen bana açık söyleyin.";
  if (findJargonInSentence(userText).length > 0) {
    emotion = "ofkeli"; delta = -15; text = "Ne demek bu? Türkçe söyler misiniz?";
  } else if (has(userText, EMPATHY)) {
    emotion = "uzgun"; delta = 10; text = "Teşekkür ederim… Annemi de iki yıl önce burada kaybettim.";
  } else if (has(userText, BAD_NEWS)) {
    emotion = "agliyor"; delta = -20; text = "Hayır… Dün akşam konuştuk, iyiydi…";
  } else if (has(userText, CLOSING)) {
    emotion = "rahatlamis"; delta = 10; text = "Tamam. Teşekkür ederim, bekleyeceğim.";
  }
  const mood = Math.max(0, Math.min(100, prevMood + delta));
  const clip = emotion === "agliyor" ? "sob" : emotion === "uzgun" ? "sigh_heavy" : emotion === "ofkeli" ? "angry_exhale" : null;
  return { emotion, intensity: 0.6, mood, clip, text, end: emotion === "rahatlamis" && turnIndex >= 3 };
}

const SPIKES_RULES: Record<SpikesKey, string[]> = {
  S1: ["oturalım", "ben hemşire", "hemşiresiyim", "uygun musunuz", "merhaba"],
  P: ["ne anlatıldı", "ne biliyorsunuz", "ne söylendi", "ne düşünüyorsunuz"],
  I: ["ister misiniz", "anlatmamı", "konuşmamı ister"],
  K: ["üzücü bir haber", "kötüleşti", "makine", "ertelendi"],
  E: ["zor olmalı", "çok zor", "anlıyorum", "buradayım", "yanınızdayım"],
  S2: ["görüşecek", "sorunuz var mı", "aklınıza takılan", "şimdi şunları", "ayarlıyorum"],
};

const SALES_QUESTION = ["nasıl", "ne kadar", "neler", "hangi", "sorun", "zorlan"];
const SALES_VALUE = ["yakıt", "tasarruf", "düşür", "kazandır", "maliyet"];
const SALES_CLOSE = ["pilot", "demo", "deneme", "toplantı", "haftaya", "teklif"];

/** Satış müşterisi (mock): soru sorulursa açılır, değer anlatılırsa ikna olur, kapanışta pilotu kabul eder. */
function mockSalesTurn(userText: string, prevMood: number, turnIndex: number): CharacterTurn {
  let emotion: Emotion = "endiseli";
  let delta = 0;
  let text = "Peki sizin farkınız ne? Piyasada bir sürü takip programı var.";
  if (has(userText, SALES_CLOSE)) {
    emotion = "rahatlamis"; delta = 10; text = "Küçük bir pilotla başlamak mantıklı. Kerem Bey'i de toplantıya çağırayım.";
  } else if (has(userText, SALES_VALUE)) {
    emotion = "sakin"; delta = 10; text = "Yakıt bizim en büyük derdimiz. Fiyat ne kadar, araç başına mı?";
  } else if (has(userText, SALES_QUESTION)) {
    emotion = "sakin"; delta = 10; text = "Geçen çeyrekte yakıt maliyetimiz yüzde on sekiz arttı. Asıl derdimiz bu.";
  }
  const mood = Math.max(0, Math.min(100, prevMood + delta));
  return { emotion, intensity: 0.5, mood, clip: null, text, end: emotion === "rahatlamis" && turnIndex >= 3 };
}

const SALES_RULES: Record<SalesKey, string[]> = {
  ACILIS: ["merhaba", "zaman ayırdığınız", "bugün", "gündem"],
  IHTIYAC: SALES_QUESTION,
  DEGER: SALES_VALUE,
  ITIRAZ: ["anlıyorum", "haklısınız", "endişenizi", "referans"],
  KAPANIS: SALES_CLOSE,
};

export function mockEvaluation(h: EvaluatorHint): Evaluation {
  const userSentences = h.dialogue
    .filter((d) => d.speaker === "user")
    .flatMap((d) => splitSentences(d.text));
  const quoteFor = (keys: string[]) => userSentences.find((s) => has(s, keys));

  if (h.scenario.framework === "SATIS") {
    const sales = (Object.keys(SALES_RULES) as SalesKey[]).map((key) => {
      const q = quoteFor(SALES_RULES[key]);
      return {
        key, label: SALES_LABELS[key], status: (q ? "yapildi" : "yapilmadi") as StepStatus,
        evidence: q ? [{ quote: q }] : [], comment: q ? "Bu adımı uyguladınız." : "Bu adım atlandı.",
      };
    });
    const done = sales.filter((s) => s.status === "yapildi");
    return {
      framework: "SATIS",
      sales,
      strengths: done.slice(0, 3).map((s) => `${s.label} adımını uyguladınız.`),
      suggestions: userSentences.slice(0, 1).map((s) => ({ original: s, better: `${s} Şu an filonuzu yönetirken en çok nerede zorlanıyorsunuz?`, why: "Ürünü anlatmadan önce ihtiyacı sormak güven verir." })),
      summary: `${done.length}/5 satış adımı uygulandı. Bu karne mock değerlendirici ile üretildi.`,
    };
  }

  if (h.scenario.framework !== "SPIKES") {
    const first = userSentences[0];
    const last = userSentences[userSentences.length - 1];
    const st = (q?: string): StepStatus => (q ? "yapildi" : "yapilmadi");
    return {
      framework: h.scenario.framework,
      structure: {
        intro: st(first), body: st(userSentences[1]), conclusion: st(userSentences.length > 2 ? last : undefined),
        answeredQuestion: userSentences.length > 0, comment: "Yapı mock değerlendirici tarafından üretildi.",
      },
      star: h.scenario.framework === "STAR"
        ? (["S", "T", "A", "R"] as const).map((key, i) => {
            const q = userSentences[i];
            return { key, present: st(q), evidence: q ? [{ quote: q }] : [], comment: "" };
          })
        : undefined,
      strengths: first ? ["Soruya doğrudan girdiniz."] : [],
      suggestions: first ? [{ original: first, better: first.replace(/^(ıı+|şey|yani)[, ]*/iu, ""), why: "Dolgu kelimesiz başlangıç daha güçlü duyulur." }] : [],
      summary: "Bu karne mock değerlendirici ile üretildi.",
    };
  }

  const spikes = (Object.keys(SPIKES_RULES) as SpikesKey[]).map((key) => {
    const q = quoteFor(SPIKES_RULES[key]);
    return {
      key, label: SPIKES_LABELS[key], status: (q ? "yapildi" : "yapilmadi") as StepStatus,
      evidence: q ? [{ quote: q }] : [], comment: q ? "Bu adımı uyguladınız." : "Bu adım atlandı.",
    };
  });
  const jargonSentence = userSentences.find((s) => findJargonInSentence(s).length > 0);
  const suggestions = jargonSentence
    ? [{ original: jargonSentence, better: "Babanız kendi başına yeterince nefes alamadığı için bir makine ona yardım ediyor.", why: "Tıbbi terimler yakını korkutur ve anlaşılmaz." }]
    : userSentences.slice(0, 1).map((s) => ({ original: s, better: `${s} Bunu duymak çok zor olmalı.`, why: "Bilgiden sonra duyguya alan açmak güven verir." }));
  return {
    framework: "SPIKES",
    spikes,
    jargonReview: jargonSentence ? findJargonInSentence(jargonSentence).map((term) => ({ term, plainAlternative: "sade Türkçe karşılık" })) : [],
    strengths: spikes.filter((s) => s.status === "yapildi").slice(0, 3).map((s) => `${s.label} adımını uyguladınız.`),
    suggestions,
    summary: `${spikes.filter((s) => s.status === "yapildi").length}/6 SPIKES adımı uygulandı. Bu karne mock değerlendirici ile üretildi.`,
  };
}

export const mockLLM: LLMProvider = {
  name: "mock",
  async complete(req) {
    const hint = req.hint as CharacterHint | EvaluatorHint | DirectorHint | VerifierHint | TrainerHint | ScenarioHint | LearnerHint | CoachHintReq | AssistHint | CvHint | InterviewHint | undefined;
    if (hint?.kind === "assistant") return JSON.stringify(mockAssist());
    if (hint?.kind === "cv") return JSON.stringify(mockCvPlan(hint));
    if (hint?.kind === "coach") return JSON.stringify(mockCoach(hint.scenario, hint.history));
    if (hint?.kind === "scenario") return JSON.stringify(mockScenarioDraft(hint.input));
    if (hint?.kind === "interview") return JSON.stringify(mockInterviewDraft(hint.input));
    if (hint?.kind === "learner") return JSON.stringify({ text: mockLearnerLine(hint.scenario.mode, hint.turn) });
    if (hint?.kind === "trainer") {
      // Mock antrenör: kurala dayalı planı ajan biçiminde döner.
      const { source: _s, ...plan } = deterministicPlan(hint.stats, hint.scenarios);
      return JSON.stringify(plan.focus.length ? plan : { ...plan, focus: [{ title: "Düzenli prova", why: "Veri az.", drill: "Haftada iki prova yapın." }] });
    }
    if (hint?.kind === "character") return JSON.stringify(mockCharacterTurn(hint));
    if (hint?.kind === "evaluator") return JSON.stringify(mockEvaluation(hint));
    if (hint?.kind === "director") return JSON.stringify(mockDirection(hint.scenario, hint.history, hint.elapsedSec));
    // Mock değerlendirici yalnızca gerçek alıntı kullandığı için mock denetçi sorun bulmaz.
    if (hint?.kind === "verifier") return JSON.stringify({ issues: [] });
    return JSON.stringify({ emotion: "sakin", intensity: 0.3, mood: 50, clip: null, text: "Anlıyorum.", end: false });
  },
};
