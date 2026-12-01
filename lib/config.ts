// .env okuma + metrik eşikleri. Model adları koda gömülmez (proje.md 0.9).
// Not: env değerleri fonksiyonla okunur ki testler process.env'i değiştirebilsin.

/** "Selin" → "SELIN", "Çağrı" → "CAGRI" (ortam değişkeni adı için). */
function asciiUpper(s: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", İ: "i" };
  return s.replace(/[çğıöşüİ]/gi, (c) => map[c] ?? map[c.toLocaleLowerCase("tr-TR")] ?? c).toUpperCase().replace(/[^A-Z0-9]/g, "_");
}

function env(name: string, fallback = ""): string {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

export type LLMProviderName = "openai" | "anthropic" | "gemini" | "mock";
export type TTSProviderName = "freya" | "elevenlabs" | "openai" | "mock";
export type LiveSTTProviderName = "freya-ws" | "openai-realtime" | "gemini-live" | "mock";
export type PostCallSTTProviderName = "whisper" | "freya" | "mock";

export const serverConfig = {
  llmProvider: () => env("LLM_PROVIDER", "openai") as LLMProviderName,
  openaiApiKey: () => env("OPENAI_API_KEY"),
  characterModel: () => env("CHARACTER_MODEL"),
  evaluatorModel: () => env("EVALUATOR_MODEL"),

  liveSttProvider: () => env("LIVE_STT_PROVIDER", "openai-realtime") as LiveSTTProviderName,
  postcallSttProvider: () => env("POSTCALL_STT_PROVIDER", "whisper") as PostCallSTTProviderName,
  fillerSource: () => env("FILLER_SOURCE", "whisper") as "whisper" | "freya-stt",
  realtimeTranscribeModel: () => env("REALTIME_TRANSCRIBE_MODEL", "gpt-4o-transcribe"),
  postcallSttModel: () => env("POSTCALL_STT_MODEL", "whisper-1"),

  freyaApiKey: () => env("FREYA_API_KEY"),
  freyaTtsBaseUrl: () => env("FREYA_TTS_BASE_URL", "https://tts.freyavoice.ai/v1"),
  freyaSttBaseUrl: () => env("FREYA_STT_BASE_URL", "https://stt.freyavoice.ai/v1"),
  freyaSttWsUrl: () => env("FREYA_STT_WS_URL", "wss://stt.freyavoice.ai/v1/audio/stream"),
  freyaTtsModel: () => env("FREYA_TTS_MODEL", "tts-1-hd"),
  freyaSttModel: () => env("FREYA_STT_MODEL", "freya-stt"),
  freyaVoice: () => env("FREYA_VOICE", "leyla"),
  freyaTurnSettleMs: () => Number(env("FREYA_TURN_SETTLE_MS", "700")),
  wsProxyPort: () => Number(env("WS_PROXY_PORT", "3001")),

  ttsProvider: () => env("TTS_PROVIDER", "freya") as TTSProviderName,
  elevenlabsApiKey: () => env("ELEVENLABS_API_KEY"),
  elevenlabsVoiceId: () => env("ELEVENLABS_VOICE_ID"),
  /** Karakter sesini yerelde değiştirmek için: ELEVENLABS_VOICE_EMRE, _MURAT…; yoksa boş (senaryodaki ses). */
  elevenlabsVoiceOverride: (characterName?: string) => (characterName ? env(`ELEVENLABS_VOICE_${asciiUpper(characterName)}`) : ""),
  elevenlabsModel: () => env("ELEVENLABS_MODEL", "eleven_v4_turbo"), // ~100 ms gecikme, duygu etiketleri; eleven_v3 daha yavaş
  openaiTtsModel: () => env("OPENAI_TTS_MODEL", "gpt-4o-mini-tts"),
  openaiTtsVoice: () => env("OPENAI_TTS_VOICE", "coral"),

  /** Hızlı ajanlar (yönetmen, canlı koç, simüle kullanıcı): konuşma sırasında çalışır; varsayılan karakter modeli. */
  agentFastModel: () => env("AGENT_FAST_MODEL", env("CHARACTER_MODEL")),
  /** Ayrıntılı ajanlar (kanıt denetçisi, antrenör, senaryo üretici, eğitmen asistanı); varsayılan değerlendirici modeli. */
  agentModel: () => env("AGENT_MODEL", env("EVALUATOR_MODEL")),
  /** Ajanı kapatmak için: AGENT_DIRECTOR=0, AGENT_VERIFIER=0, AGENT_COACH=0 … (varsayılan açık). */
  agentEnabled: (name: "director" | "verifier" | "coach" | "trainer" | "scenario" | "assistant") => env(`AGENT_${name.toUpperCase()}`, "1") !== "0",
  /** Eğitmenin ürettiği senaryoların klasörü (kişisel veri içermez). */
  customScenariosDir: () => env("CUSTOM_SCENARIOS_DIR", "data/scenarios-custom"),

  defaultInputMode: () => env("DEFAULT_MODE", "voice") as "voice" | "text",
  demoReplay: () => env("DEMO_REPLAY", "0") === "1",
  /** Eski JSON oturum klasörü: yalnızca veritabanına ilk aktarım için okunur. */
  sessionsDir: () => env("SESSIONS_DIR", "data/sessions"),
  /** Yerel SQLite veritabanı dosyası (kayıt içerikleri şifreli). */
  dbPath: () => env("DB_PATH", "data/prova.db"),
  /** Karnelerin saklama süresi (gün); dolunca kayıt kendiliğinden silinir. */
  retentionDays: () => Math.max(1, Number(env("RETENTION_DAYS", "90")) || 90),

  /**
   * Eğitmen girişi şifresi. Tanımlıysa eğitmen olarak girmek için bu şifre gerekir. Tanımlı değilse:
   * geliştirme ortamında şifresiz girilir (deneme), üretimde (NODE_ENV=production) eğitmen girişi kapalıdır.
   */
  instructorPassword: () => env("INSTRUCTOR_PASSWORD"),

  // ── Santral (NCVAV) telefon botu ── Değerler yalnızca .env'de; tarayıcıya yalnızca eğitmenin bot sayfasına gider.
  santralExtension: () => env("SANTRAL_SIP_EXTENSION"),
  /** SIP kullanıcı adı (panelde "DAHILI-HESAPADI" biçiminde); boşsa dahili numarası. */
  santralSipUsername: () => env("SANTRAL_SIP_USERNAME", env("SANTRAL_SIP_EXTENSION")),
  santralSipPassword: () => env("SANTRAL_SIP_PASSWORD"),
  santralSipDomain: () => env("SANTRAL_SIP_DOMAIN", "cls.ncvav.com"),
  santralWssUrl: () => env("SANTRAL_WSS_URL", "wss://cls.ncvav.com:4443/ws"),
  /** ICE için STUN sunucusu; "yok" yazılırsa kullanılmaz (STUN sunucusu yalnızca IP adresini görür). */
  santralStunUrl: () => env("SANTRAL_STUN_URL", "stun:stun.l.google.com:19302"),
  santralApiToken: () => env("SANTRAL_API_TOKEN"),
  /** "Beni ara": botun dış arama öneki (santral panelinde Çağrı Yön Kuralları → Giden Çağrı). "0" → 05321234567. */
  santralDialPrefix: () => env("SANTRAL_DIAL_PREFIX", "0"),
  /** Ücretli uç ve kayıt sınırlarını topluca ölçekler (1 = varsayılan; 2 = iki katı). lib/guard.ts */
  paidRateScale: () => {
    const n = Number(env("PAID_RATE_SCALE", "1"));
    return Number.isFinite(n) && n > 0 ? n : 1;
  },
};

/** Zaman aşımları (ms). Spesifikasyon: karakter 6 sn, TTS ilk ses 4 sn. Env yalnızca testler içindir. */
export const TIMEOUTS = {
  get characterMs() {
    return Number(env("CHARACTER_TIMEOUT_MS", "6000"));
  },
  get ttsFirstAudioMs() {
    return Number(env("TTS_TIMEOUT_MS", "4000"));
  },
};

/** Metrik eşikleri — proje.md bölüm 10. Hepsi ayarlanabilir. */
export const THRESHOLDS = {
  wpm: {
    "zor-konusma": { min: 90, max: 130 },
    sahne: { min: 110, max: 150 },
    satis: { min: 110, max: 150 },
  },
  longPauseSec: 2.0,
  longPausePerMinWarn: 2,
  fillersPerMinHigh: 4,
  interruptionToleranceMs: 300,
  interruptionWarnCount: 2,
  silence: { rushedBelowSec: 2, goodMaxSec: 6, longAboveSec: 8 },
  monotony: { monotoneBelow: 2.0, livelyAbove: 4.5, minSamples: 10 },
  gazeWarnBelow: 0.5,
  /** Bu orandan itibaren göz teması iyi sayılır (puanda tam puan, özette güçlü yön). */
  gazeGoodFrom: 0.7,
  // minSilenceMs: bu kadar sessizlik olunca kullanıcının turu bitmiş sayılır (düşünürken verilen kısa duraklamalar turu bölmesin).
  vad: { rmsThreshold: 0.02, minSilenceMs: 1000 },
  evidenceSimilarity: 0.85,
  moodMaxDeltaPerTurn: 25,
} as const;

export const EMOTIONAL_EMOTIONS = ["agliyor", "uzgun", "sokta"] as const;
