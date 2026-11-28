// bench-cost: 5 dakikalık bir oturumun tahmini maliyeti (STT + LLM + TTS + değerlendirme).
// FİYATLARI SAĞLAYICILARIN GÜNCEL FİYAT SAYFALARINDAN ELLE GİRİN — script fiyat uydurmaz.
// Fiyat girilmemiş kalemler tabloda "fiyat girilmedi" görünür.
import { writeSection } from "./common";

/** USD. null = henüz girilmedi. Kaynak linkini yanına not edin. */
const PRICES: Record<string, { unit: string; usd: number | null; source: string }> = {
  liveStt: { unit: "dakika (canlı STT)", usd: null, source: "OpenAI / Freya fiyat sayfası" },
  postcallStt: { unit: "dakika (whisper-1)", usd: null, source: "OpenAI fiyat sayfası" },
  charIn: { unit: "1M giriş token (karakter modeli)", usd: null, source: "LLM fiyat sayfası" },
  charOut: { unit: "1M çıkış token (karakter modeli)", usd: null, source: "LLM fiyat sayfası" },
  evalIn: { unit: "1M giriş token (değerlendirici)", usd: null, source: "LLM fiyat sayfası" },
  evalOut: { unit: "1M çıkış token (değerlendirici)", usd: null, source: "LLM fiyat sayfası" },
  tts: { unit: "1M karakter (TTS)", usd: null, source: "Freya panel / ElevenLabs / OpenAI" },
};

// 5 dk oturum varsayımları (bench sonuçlarıyla güncelleyin)
const SESSION_MIN = 5;
const USER_SPEECH_MIN = 2.5; // kullanıcının konuştuğu süre
const TURNS = 12; // karakter turu
const CHAR_PROMPT_TOKENS = 1500; // sistem prompt'u + geçmiş (tur başına ortalama)
const CHAR_OUT_TOKENS = 80;
const EVAL_IN_TOKENS = 6000;
const EVAL_OUT_TOKENS = 1500;
const TTS_CHARS_PER_TURN = 90;

const items: [string, number, keyof typeof PRICES, number][] = [
  ["Canlı STT", SESSION_MIN, "liveStt", 1],
  ["Konuşma sonu STT", USER_SPEECH_MIN, "postcallStt", 1],
  ["Karakter LLM giriş", TURNS * CHAR_PROMPT_TOKENS, "charIn", 1e-6],
  ["Karakter LLM çıkış", TURNS * CHAR_OUT_TOKENS, "charOut", 1e-6],
  ["Değerlendirici giriş", EVAL_IN_TOKENS, "evalIn", 1e-6],
  ["Değerlendirici çıkış", EVAL_OUT_TOKENS, "evalOut", 1e-6],
  ["TTS", TURNS * TTS_CHARS_PER_TURN, "tts", 1e-6],
];

let total = 0;
let missing = 0;
const rows = items.map(([label, qty, key, scale]) => {
  const p = PRICES[key]!;
  if (p.usd === null) {
    missing++;
    return [label, qty.toLocaleString("tr-TR"), p.unit, "fiyat girilmedi", "—"];
  }
  const cost = qty * scale * p.usd;
  total += cost;
  return [label, qty.toLocaleString("tr-TR"), p.unit, `$${p.usd}`, `$${cost.toFixed(4)}`];
});
rows.push(["TOPLAM", "", "", "", missing ? `eksik ${missing} kalem` : `$${total.toFixed(3)}`]);

writeSection("bench-cost (5 dk oturum)", ["Kalem", "Miktar", "Birim", "Birim fiyat", "Maliyet"], rows, [
  "Fiyatlar scripts/provider-bench/bench-cost.ts içindeki PRICES tablosuna elle girilir.",
  "Varsayımlar (tur sayısı, token) bench-roundtrip ve gerçek prova oturumlarından güncellenmeli.",
]);
