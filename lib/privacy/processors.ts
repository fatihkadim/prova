// Etkin hizmet sağlayıcılar (veri işleyenler): hukuki metinler bu listeyi o anki yapılandırmadan üretir.
// Böylece .env'de sağlayıcı değişince aydınlatma metni de kendiliğinden doğru kalır.
import { serverConfig } from "@/lib/config";

export interface Processor {
  id: string;
  name: string;
  /** Şirket ve işleme yeri (kamuya açık bilgiye göre; sözleşmeyle teyit edilmelidir). */
  location: string;
  abroad: boolean | null;
  purpose: string;
  /** Sağlayıcıya giden veri. */
  data: string;
  /** Kullanıcının sesi ya da sözleri gidiyor mu? */
  receivesUserContent: boolean;
}

const OPENAI = { name: "OpenAI (OpenAI, L.L.C.)", location: "Amerika Birleşik Devletleri", abroad: true } as const;
const ANTHROPIC = { name: "Anthropic (Anthropic, PBC)", location: "Amerika Birleşik Devletleri", abroad: true } as const;
const GOOGLE = { name: "Google Gemini (Google LLC)", location: "Amerika Birleşik Devletleri", abroad: true } as const;
const FREYA = { name: "Freya (freyavoice.ai)", location: "İşleme yeri sözleşmeyle teyit edilmelidir", abroad: null } as const;
const ELEVEN = { name: "ElevenLabs (Eleven Labs, Inc.)", location: "Amerika Birleşik Devletleri", abroad: true } as const;

export function activeProcessors(): Processor[] {
  const out: Processor[] = [];
  const add = (p: Processor) => {
    const same = out.find((x) => x.name === p.name);
    if (!same) return void out.push(p);
    same.purpose = `${same.purpose}; ${p.purpose}`;
    same.data = same.data === p.data ? same.data : `${same.data}; ${p.data}`;
    same.receivesUserContent ||= p.receivesUserContent;
    same.id = `${same.id}+${p.id}`;
  };

  const llm = serverConfig.llmProvider();
  const llmBase = llm === "anthropic" ? ANTHROPIC : llm === "gemini" ? GOOGLE : llm === "openai" ? OPENAI : null;
  if (llmBase) {
    add({
      id: "llm", ...llmBase,
      purpose: "Sanal karakterin cevapları, karne değerlendirmesi ve yardımcı yapay zekâ ajanları (yönetmen, kanıt denetçisi, canlı koç, antrenör, eğitmen asistanı, senaryo üretici)",
      data: "Maskelenmiş konuşma metni, karne ve ölçüm özetleri; antrenörde yalnızca toplu sayılar",
      receivesUserContent: true,
    });
  }

  const live = serverConfig.liveSttProvider();
  if (live === "openai-realtime") add({ id: "stt-canli", ...OPENAI, purpose: "Konuşmanın canlı olarak yazıya çevrilmesi (tarayıcıdan doğrudan bağlantı)", data: "Prova sırasındaki sesiniz ve IP adresiniz", receivesUserContent: true });
  if (live === "freya-ws") add({ id: "stt-canli", ...FREYA, purpose: "Konuşmanın canlı olarak yazıya çevrilmesi", data: "Prova sırasındaki sesiniz", receivesUserContent: true });
  if (live === "gemini-live") add({ id: "stt-canli", ...GOOGLE, purpose: "Konuşmanın canlı olarak yazıya çevrilmesi", data: "Prova sırasındaki sesiniz", receivesUserContent: true });

  const post = serverConfig.postcallSttProvider();
  if (post === "whisper") add({ id: "stt-sonra", ...OPENAI, purpose: "Prova bitince ses ölçümleri (hız, duraklama, dolgu kelimeleri) için sesin yeniden yazıya çevrilmesi", data: "Provanın ses kaydı (yalnızca bu işlem süresince)", receivesUserContent: true });
  if (post === "freya") add({ id: "stt-sonra", ...FREYA, purpose: "Prova bitince ses ölçümleri için sesin yeniden yazıya çevrilmesi", data: "Provanın ses kaydı (yalnızca bu işlem süresince)", receivesUserContent: true });

  // Karakter sesi: ana sağlayıcı + aynı cinsiyette yedekler (Freya, ElevenLabs, OpenAI) — üçü de kullanılabilir.
  if (serverConfig.ttsProvider() !== "mock") {
    const tts = { purpose: "Sanal karakterin cümlelerinin seslendirilmesi", data: "Yalnızca karakterin cümleleri (sizin sesiniz gitmez)", receivesUserContent: false };
    add({ id: "tts", ...FREYA, ...tts });
    add({ id: "tts", ...ELEVEN, ...tts });
    add({ id: "tts", ...OPENAI, ...tts });
  }
  return out;
}

/** Kamera açılınca yüz noktası modelinin indirildiği yerler (görüntü gönderilmez; yalnızca IP adresi görünür). */
export const CAMERA_CDNS = [
  { name: "jsDelivr (cdn.jsdelivr.net)", what: "Yüz noktası tespit kütüphanesi (MediaPipe) dosyaları" },
  { name: "Google Cloud Storage (storage.googleapis.com)", what: "Yüz noktası modeli dosyası" },
];
