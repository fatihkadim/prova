// Bütün paylaşılan tipler — proje.md bölüm 7.
// Zaman birimleri: TimelineEvent.t ve DialogueLine.t → ms (t0 = kayıt başlangıcı).
// WhisperWord ve Metrics içindeki zamanlar → saniye.

export type Mode = "zor-konusma" | "sahne" | "satis";
export type Emotion =
  | "sakin" | "endiseli" | "uzgun" | "agliyor" | "ofkeli" | "sokta" | "rahatlamis";
export type ClipId =
  | "sigh_soft" | "sigh_heavy" | "sob" | "cry_short" | "angry_exhale" | "hmm" | "gasp";

export const EMOTIONS: readonly Emotion[] = [
  "sakin", "endiseli", "uzgun", "agliyor", "ofkeli", "sokta", "rahatlamis",
] as const;
export const CLIP_IDS: readonly ClipId[] = [
  "sigh_soft", "sigh_heavy", "sob", "cry_short", "angry_exhale", "hmm", "gasp",
] as const;

export type Framework = "SPIKES" | "STAR" | "SUNUM" | "SATIS";

export type VoiceProviderName = "freya" | "elevenlabs" | "openai";

/**
 * Karakter sesi. Ana sağlayıcı çalışmazsa (kredi, anahtar, hata) zincirdeki diğer sağlayıcılarda
 * aynı cinsiyette yedek sesler kullanılır; yedek verilmezse o sağlayıcının varsayılan sesi çalar.
 */
export interface CounterpartVoice {
  provider: VoiceProviderName;
  voiceId: string;
  fallbackFreyaVoiceId?: string;
  fallbackElevenlabsVoiceId?: string;
  fallbackOpenaiVoice?: string;
}

export type CounterpartId = "kadin" | "erkek";
/** Karşıdaki kişi seçeneği: kimlik + ses. Verilmeyen alanlar temel senaryodan gelir. */
export interface Counterpart {
  id: CounterpartId;
  label: string;
  name: string;
  age?: number;
  relation?: string;
  avatar: string;
  voice: CounterpartVoice;
  brief?: string;
}

export interface Scenario {
  id: string;
  mode: Mode;
  title: string;
  difficulty: "sakin" | "endiseli" | "ofkeli";
  /** Hedef konuşma süresi (dakika); karakter +1 dakikadan sonra kapatır. */
  durationMin: number;
  brief: string;
  learnerRole: string;
  character?: {
    name: string; age: number; relation: string;
    /** Öğrenciye senaryo seçerken gösterilen kısa hikâye (gizli bilgi içermez). */
    backstory?: string;
    /** Karakterin kendi ağzından, o anki aklındakini söyleyen kısa cümle. */
    quote?: string;
    personality: string;
    startEmotion: Emotion;
    /** Açık karar: spesifikasyonda yok, duygu çizgisinin başlangıcı için eklendi. */
    startMood?: number;
    knows: string;
    hiddenInfo: string[];
    /** Karakterin konuşma boyunca sırayla, doğal biçimde soracağı sorular (konuşmayı canlı ve uzun tutar). */
    questions?: string[];
    triggers: { onJargon: string; onBluntNews: string; onEmpathy: string; onRush: string };
    voice: CounterpartVoice;
    /** Görsel dosya adı kökü (public/characters/<avatar>-<duygu>.webp); yoksa addan türetilir. */
    avatar?: string;
  };
  /** Eğitmenin senaryo üretici ajanla oluşturduğu senaryo (lib/scenarios/custom.ts). */
  /** owner: kullanıcının kendi oluşturduğu senaryoda cihaz özeti; yalnızca o cihaz görür ve açar. */
  custom?: { createdBy: string; createdAt: string; owner?: string };
  question?: string;
  /** Açık karar: Sahne modunda mülakatçının tek takip sorusu. */
  followUp?: string;
  /** Sahne modunda sırayla sorulacak takip soruları (varsa followUp yerine kullanılır). */
  followUps?: string[];
  /** Karşıdaki kişi seçenekleri (kadın/erkek): ses ve kimlik. Vaka sayfasında seçilir. */
  counterparts?: Counterpart[];
  /** Seçilmiş seçenekle oluşturulan senaryoda: temel senaryo kimliği ve seçilen seçenek. */
  baseId?: string;
  counterpartId?: CounterpartId;
  /** Sahne modunda (karakter yoksa) seçilen mülakatçı. */
  /** Sahne modunda mülakatçı: adı, unvanı (ör. "İnsan Kaynakları Uzmanı"), görseli, sesi. */
  interviewer?: { name: string; title?: string; avatar: string; voice: CounterpartVoice };
  framework: Framework;
  /** CV'ye dayalı mülakat: başlamadan önce CV yüklenir, mülakatçı sorularını CV'den çıkarır (lib/cv). */
  needsCv?: boolean;
  /** Telefon görüşmesi olarak yazılmış senaryo (telefon botunda yalnızca bunlar listelenir). */
  channel?: "telefon";
  /** Hayat alanı (lib/scenarios/contexts.ts): sağlık, iş, gündelik, satış, pazarlık, mülakat. Yoksa moddan çıkarılır. */
  context?: import("@/lib/scenarios/contexts").ScenarioContext;
  /** Kameraya bakışın bu senaryodaki önemi; yoksa kanal ve bağlamdan çıkarılır (lib/scenarios/gaze-importance.ts). */
  gazeImportance?: import("@/lib/scenarios/gaze-importance").GazeImportance;
  /** Karakterin tutarlı kalması gereken gerçekler: Zor Konuşma'da vaka, Satış'ta ürün ve müşteri şirket bilgisi. */
  medicalFacts?: string;
}

/** Karakter LLM'inin her turdaki çıktısı */
export interface CharacterTurn {
  emotion: Emotion;
  intensity: number;
  mood: number;
  clip: ClipId | null;
  text: string;
  end: boolean;
}

export type TimelineEvent =
  | { t: number; type: "user_speech_start" | "user_speech_end" }
  | { t: number; type: "char_audio_start" | "char_audio_end"; turn: number; emotion: Emotion }
  | { t: number; type: "barge_in"; turn: number }
  | { t: number; type: "pitch"; hz: number | null }
  | { t: number; type: "gaze"; atCamera: boolean };

export interface WhisperWord { word: string; start: number; end: number }
export interface DialogueLine { speaker: "user" | "character"; text: string; t: number; emotion?: Emotion; /** Karakter satırında o turun mood değeri. */ mood?: number;
  /** Karakter satırı: kullanıcı sözünü kesti, cümle sonuna kadar duyulmadı. */ interrupted?: boolean;
  /** Kullanıcı satırı elle düzeltildiyse ses tanımanın ilk yazdığı metin (ses ölçümleri sesten gelir, değişmez). */ original?: string }

/** Karakter turunun duygu çizgisi için özeti (moodCurve hesabında kullanılır). */
export interface CharacterTurnLog { turn: number; mood: number; emotion: Emotion; t: number }

export interface Metrics {
  measured: boolean;
  /** Açık karar: whisper çökerse tur bazlı yaklaşık hesap → true */
  approximate?: boolean;
  speakingTimeSec: number;
  wpm: number;
  longPauses: { count: number; items: { at: number; durSec: number }[] };
  fillers: {
    total: number; perMin: number; byWord: Record<string, number>; at: number[];
    /** "olası dolgu" — toplam puana katılmaz */
    weak?: { total: number; byWord: Record<string, number> };
  };
  interruptions?: { count: number; items: { at: number; overlapSec: number }[] };
  silenceTolerance?: { afterEmotionalTurns: { turn: number; waitSec: number }[]; avgSec: number };
  jargon?: { term: string; at: number; sentence: string }[];
  /** Plaza dili: Türkçeye karışan İngilizce iş kelimeleri ve Türkçe karşılıkları (lib/metrics/plaza.ts). */
  plaza?: { term: string; alternative: string; at: number; sentence: string }[];
  /** Hitap: siz/sen işaret sayıları, "Hanım/Bey" kullanımı ve uyarılar (lib/metrics/address.ts). */
  address?: {
    siz: number; sen: number; honorific: number;
    issues: { kind: "sen" | "samimi" | "yalin-ad" | "soyad" | "bay-bayan"; term: string; at: number; sentence: string; tip: string }[];
  };
  /** Türk nezaket kalıpları: söylenenler ve bağlama göre eksik kalanlar (lib/metrics/courtesy.ts). */
  courtesy?: {
    found: { kind: "selam" | "rica" | "tesekkur" | "ozur" | "dilek" | "kapanis"; phrase: string; at: number; sentence: string }[];
    tips: string[];
  };
  monotony?: { semitoneStd: number; label: "monoton" | "dengeli" | "canli" };
  /** importance: senaryonun göz temasına verdiği önem (konuşma sırasında kaydedilir; eski karnelerde yok → "normal"). */
  gaze?: { atCameraRatio: number; importance?: import("@/lib/scenarios/gaze-importance").GazeImportance };
  moodCurve: { t: number; mood: number }[];
}

export type StepStatus = "yapildi" | "kismen" | "yapilmadi";
export interface EvidenceItem {
  quote: string;
  at?: number;
  evidenceFound?: boolean;
}
export type SpikesKey = "S1" | "P" | "I" | "K" | "E" | "S2";
export interface SpikesStep {
  key: SpikesKey;
  label: string;
  status: StepStatus;
  evidence: EvidenceItem[];
  comment: string;
}
export type SalesKey = "ACILIS" | "IHTIYAC" | "DEGER" | "ITIRAZ" | "KAPANIS";
/** Satış görüşmesi adımı: SPIKES adımıyla aynı biçim, farklı anahtarlar. */
export interface SalesStep {
  key: SalesKey;
  label: string;
  status: StepStatus;
  evidence: EvidenceItem[];
  comment: string;
}
export interface Suggestion { original: string; better: string; why: string }
export interface StarItem { key: "S" | "T" | "A" | "R"; present: StepStatus; evidence: EvidenceItem[]; comment: string }

export interface Evaluation {
  framework: Framework;
  spikes?: SpikesStep[];
  sales?: SalesStep[];
  star?: StarItem[];
  structure?: { intro: StepStatus; body: StepStatus; conclusion: StepStatus; answeredQuestion: boolean; comment: string };
  jargonReview?: { term: string; plainAlternative: string }[];
  strengths: string[];
  suggestions: Suggestion[];
  summary: string;
  /** Kanıt denetçisi (lib/agents/verifier.ts); eski karnelerde yok. */
  review?: EvaluationReview;
}

export interface Session {
  id: string; scenarioId: string; mode: Mode; inputMode: "voice" | "text";
  createdAt: string;
  dialogue: DialogueLine[];
  words: WhisperWord[];
  timeline: TimelineEvent[];
  metrics: Metrics;
  evaluation: Evaluation;
  instructor?: { approved: boolean; edits: Partial<Evaluation>; note: string; at: string; /** Onaylayan eğitmenin adı (rol girişinden). */ by?: string };
  /** Tanı amaçlı: canlı STT'nin döndürdüğü her nihai metin ve atıldıysa nedeni (yankı, prompt…). */
  sttLog?: SttLogEntry[];
  /** Her tur: kullanıcı sustu → karakter sesi duyuldu (ms). */
  turnLatencyMs?: number[];
  /** Görüşme kanalı: yoksa web. "telefon": santral üzerinden telefon botuyla yapıldı. */
  channel?: "web" | "telefon";
  /** Telefonda alınan açık rıza: sözlü ("evet") ya da tuşla (1). */
  phoneConsent?: { method: "soz" | "tus"; at: string };
}

export interface SttLogEntry { t: number; text: string; dropped: "bos" | "prompt" | "yanki" | null; duringPlayback: boolean }

export const SPIKES_LABELS: Record<SpikesKey, string> = {
  S1: "Ortamı hazırlama",
  P: "Algıyı öğrenme",
  I: "Davet / izin",
  K: "Bilgi verme",
  E: "Duygulara yanıt",
  S2: "Özet ve plan",
};

export const SALES_LABELS: Record<SalesKey, string> = {
  ACILIS: "Açılış ve gündem",
  IHTIYAC: "İhtiyacı keşfetme",
  DEGER: "Değeri ihtiyaca bağlama",
  ITIRAZ: "İtirazı karşılama",
  KAPANIS: "Kapanış ve sonraki adım",
};

// ───────────── Yardımcı ajanlar (lib/agents) ─────────────

export type DirectorPhase = "acilis" | "gelisme" | "doruk" | "kapanis";

/** Yönetmen ajanının bir sonraki karakter turu için kararı. */
export interface Direction {
  phase: DirectorPhase;
  /** Karaktere bu tur için kısa yönerge (kullanıcıya gösterilmez). */
  guidance: string;
  /** Bu turda açılmasına izin verilen gizli bilgi (1'den başlar); null = bu tur açma. */
  revealHint: number | null;
  /** Karakter konuşmayı şimdi bitirebilir mi? */
  allowEnd: boolean;
  /** Kullanıcının henüz yapmadığı, çerçeveye göre beklenen adımlar (kısa). */
  pendingGoals: string[];
}

export type CoachKind = "empati" | "jargon" | "acele" | "soru" | "yapi" | "olumlu" | "diger";
/** Canlı koçun tek fısıltısı. */
export interface CoachHint {
  hint: string; kind: CoachKind; tone: "ipucu" | "uyari" | "tebrik"; source: "kural" | "ajan";
  /** Kullanıcının söyleyebileceği kısa bir başlangıç ("Bunu duymak zor olmalı…"). */
  example?: string;
}
/** Canlı koçun çerçeve adımlarına bakışı: yapılanlar ve sıradaki adım (lib/agents/coach-live.ts COACH_STEPS anahtarları). */
export interface CoachProgress { done: string[]; next: string | null }

/** Kanıt denetçisinin karneye yaptığı düzeltme. */
export interface ReviewCorrection { section: "spikes" | "sales" | "star"; key: string; from: StepStatus; to: StepStatus; reason: string }
export interface EvaluationReview {
  /** Denetçi çalıştı mı (kapalıysa ya da zaman aşımındaysa false). */
  verified: boolean;
  /** Değerlendirici denetçi geri bildirimiyle karneyi bir kez yeniden yazdı mı? */
  revised: boolean;
  corrections: ReviewCorrection[];
  checkedAt: string;
}
