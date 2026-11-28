// Yardımcı ajanların deterministik mock cevapları: internetsiz testler, E2E ve DEMO_REPLAY için.
// Her biri gerçek ajanın JSON biçimini birebir üretir (zod şeması aynı).
import type { DialogueLine, Direction, Scenario } from "@/lib/types";
import { normalizeTr } from "@/lib/metrics/normalize";
import { findJargonInSentence } from "@/lib/metrics/jargon";
import { COACH_STEPS } from "./coach-live";

const has = (text: string, list: string[]) => list.some((k) => normalizeTr(text).includes(normalizeTr(k)));
const userLines = (h: DialogueLine[]) => h.filter((l) => l.speaker === "user");

/** Mock koç: kurallar zaten yakalamadıysa yapıyla ilgili tek bir ipucu, yoksa susar. */
export function mockCoach(scenario: Scenario, history: DialogueLine[]): { hint: string; kind: string; tone: string; example?: string; done: string[]; next: string | null } {
  const n = userLines(history).length;
  const steps = COACH_STEPS[scenario.framework].map((s) => s.key);
  const done = steps.slice(0, Math.min(n, steps.length));
  const next = steps[done.length] ?? null;
  if (n === 2) {
    return {
      hint: scenario.framework === "SATIS" ? "Ürünü anlatmadan önce bir açık uçlu soru sorun." : "Ne bildiğini sorun, sonra anlatın.",
      example: scenario.framework === "SATIS" ? "Şu an bu işi nasıl yürütüyorsunuz?" : "Size şimdiye kadar ne anlatıldı?",
      kind: "soru", tone: "ipucu", done, next,
    };
  }
  return { hint: "", kind: "diger", tone: "ipucu", done, next };
}

/** Mock eğitmen asistanı: karnedeki ilk "yapıldı" ve ilk "yapılmadı" adımından not taslağı; öneri yok. */
export function mockAssist(): { noteDraft: string; flags: { label: string; detail: string; severity: string }[]; suggestions: never[] } {
  return {
    noteDraft: "Konuşmaya kendinizi tanıtarak başlamanız güven verdi. Bir sonraki provada bilgiyi verdikten sonra kısa bir sessizlik bırakıp duyguyu adlandırmayı deneyin: “Bunu duymak çok zor olmalı.”",
    flags: [{ label: "Mock bayrak", detail: "Bu taslak mock asistan tarafından üretildi.", severity: "bilgi" }],
    suggestions: [],
  };
}

export function mockDirection(scenario: Scenario, history: DialogueLine[], elapsedSec: number): Direction {
  const n = userLines(history).length;
  const lastUser = userLines(history).at(-1)?.text ?? "";
  const phase: Direction["phase"] = n <= 1 ? "acilis" : n <= 3 ? "gelisme" : n <= 5 ? "doruk" : "kapanis";
  const empathy = has(lastUser, ["zor olmalı", "anlıyorum", "yanınızdayım", "buradayım", "haklısınız"]);
  const asked = /\?\s*$/.test(lastUser.trim());
  const hiddenCount = scenario.character?.hiddenInfo.length ?? 0;
  const revealHint = (empathy || asked) && hiddenCount > 0 ? Math.min(hiddenCount, Math.max(1, n - 1)) : null;
  const guidance = findJargonInSentence(lastUser).length
    ? "Anlamadığın terimi sor, sesinde gerginlik olsun."
    : empathy
      ? "Biraz yumuşa, kısa bir duygu paylaş."
      : phase === "kapanis"
        ? "Sıradaki adımı sor ve konuşmayı toparlamaya hazır ol."
        : "Kısa tepki ver ve aklındaki sıradaki soruyu sor.";
  return {
    phase,
    guidance,
    revealHint,
    allowEnd: n >= 4 || elapsedSec >= scenario.durationMin * 60,
    pendingGoals: scenario.framework === "SATIS" ? ["İhtiyacı keşfetme", "Kapanış ve sonraki adım"] : ["Duygulara yanıt", "Özet ve plan"],
  };
}

/** Mock senaryo yazarı: tariften bağımsız, şemaya uygun kurgusal bir taslak (eğitmen ekranı testleri için). */
export function mockScenarioDraft(input: { mode: "zor-konusma" | "satis"; description: string; gender: "kadin" | "erkek" }) {
  const name = input.gender === "kadin" ? "Zehra" : "Kemal";
  const firstWords = input.description.replace(/\s+/g, " ").trim().split(" ").slice(0, 4).join(" ");
  if (input.mode === "satis") {
    return {
      title: `Deneme satışı: ${firstWords}`.slice(0, 80), difficulty: "endiseli", durationMin: 8,
      brief: `Orta ölçekli bir üretim firması yeni bir yazılım arıyor. ${name} Bey/Hanım ile ilk görüşmeniz. İhtiyacını keşfedin, değeri bağlayın ve somut bir sonraki adım alın.`,
      learnerRole: "Bir yazılım şirketinde satış temsilcisisiniz.",
      medicalFacts: "Ürün: stok takip yazılımı. Fiyat: kullanıcı başı aylık 300 TL. Kurulum 2 hafta. 30 günlük ücretsiz deneme.",
      character: {
        name, age: 45, relation: "Satın Alma Müdürü, Deneme Üretim", backstory: "Yirmi yıldır üretimde. Bütçesi sınırlı.", quote: "Bize ne kazandıracak, onu söyleyin.",
        personality: "Temkinli, sayılarla konuşur, abartıdan hoşlanmaz.", startEmotion: "endiseli", startMood: 40,
        knows: "Görüşmeyi kabul etti ama yoğun. Ürünü bilmiyor.",
        hiddenInfo: ["Geçen yıl başka bir yazılım yarıda kaldı.", "Bütçe aylık en fazla 20.000 TL.", "Kararı genel müdürle birlikte verecek."],
        questions: ["Sizin farkınız ne?", "Kurulum ne kadar sürer?", "Fiyat ne kadar?"],
        triggers: { onJargon: "Sade anlatmanızı istersin. mood −10.", onBluntNews: "Sabrın azalır. mood −15.", onEmpathy: "Açılırsın. mood +10.", onRush: "Rahatsız olursun. mood −15." },
      },
    };
  }
  return {
    title: `Deneme vakası: ${firstWords}`.slice(0, 80), difficulty: "endiseli", durationMin: 8,
    brief: `Hastanın yakını ${name} bekleme salonunda. Ona tetkik sonucunun beklenenden ciddi çıktığını anlatmanız ve bir plan vermeniz gerekiyor.`,
    learnerRole: "Dahiliye servisinde hemşiresiniz.",
    medicalFacts: "Hasta: 70 yaşında. Tetkik sonucu ciddi; doktor saat 16:00'da aileyle görüşecek. Ağrısı kontrol altında.",
    character: {
      name, age: 40, relation: input.gender === "kadin" ? "kızı" : "oğlu", backstory: "Sabahtan beri bekliyor.", quote: "Bir şey mi oldu, neden kimse bir şey söylemiyor?",
      personality: "Kaygılı, net cevap ister, ailesine bağlı.", startEmotion: "endiseli", startMood: 45,
      knows: "Annesinin/babasının tetkike girdiğini biliyor, sonucu bilmiyor.",
      hiddenInfo: ["Kardeşi yurt dışında.", "Geçen yıl başka bir yakınını kaybetti.", "İşinden izin alamıyor."],
      questions: ["Sonuç ne çıktı?", "Doktorla ne zaman konuşabilirim?", "Şimdi ne yapmalıyım?"],
      triggers: { onJargon: "Kafan karışır: \"Türkçe söyler misiniz?\" mood −15.", onBluntNews: "Şoka girersin. mood −25.", onEmpathy: "Biraz rahatlarsın. mood +10.", onRush: "Öfkelenirsin. mood −10." },
    },
  };
}

const MOCK_LEARNER: Record<"zor-konusma" | "satis", string[]> = {
  "zor-konusma": [
    "Merhaba, ben servis hemşiresiyim. Şöyle oturalım mı, konuşmaya uygun musunuz?",
    "Şu ana kadar size neler anlatıldı? Bunu duymak çok zor olmalı, anlıyorum.",
    "Doktorumuz saat dörtte sizinle görüşecek, ben de buradayım. Aklınıza takılan bir şey var mı?",
  ],
  satis: [
    "Merhaba, zaman ayırdığınız için teşekkürler. Bugün ihtiyaçlarınızı konuşmak istiyorum.",
    "Şu an stok takibinde en çok nerede zorlanıyorsunuz?",
    "Anlıyorum. Önce küçük bir pilotla başlayalım mı, haftaya bir demo ayarlayabilirim.",
  ],
};
export function mockLearnerLine(mode: Scenario["mode"], turn: number): string {
  const lines = MOCK_LEARNER[mode === "satis" ? "satis" : "zor-konusma"];
  return lines[Math.min(turn, lines.length - 1)]!;
}
