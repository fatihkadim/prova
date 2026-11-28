import type { WhisperWord } from "@/lib/types";

export interface PostCallResult { text: string; words: WhisperWord[]; segments: unknown[] }

export interface PostCallSTTProvider {
  name: "whisper" | "freya" | "mock";
  transcribe(file: Blob, lang: "tr"): Promise<PostCallResult>;
  supportsWordTimestamps: boolean;
}

export type STTErrorCode = "bad_request" | "too_large" | "no_credit" | "rate_limited" | "unknown";

export class STTProviderError extends Error {
  constructor(public readonly provider: string, public readonly code: STTErrorCode, public readonly status: number | null, message: string) {
    super(`[${provider}] ${message}`);
    this.name = "STTProviderError";
  }
  /** Kullanıcıya gösterilecek Türkçe mesaj. */
  get userMessage(): string {
    switch (this.code) {
      case "no_credit": return "Ses tanıma servisinin kredisi bitti; yedek servise geçildi.";
      case "rate_limited": return "Ses tanıma servisi yoğun; yedek servise geçildi.";
      case "too_large": return "Kayıt çok uzun; yedek servisle işlendi.";
      case "bad_request": return "Ses dosyası işlenemedi.";
      default: return "Ses tanıma servisine ulaşılamadı.";
    }
  }
}

/** HTTP durum kodu → hata kodu. Freya: 400 (dosya/format/boyut), 403 (kimlik/kredi), 429 (hız limiti). */
export function mapSttStatus(status: number | null, message = ""): STTErrorCode {
  if (status === 400) return /15 ?mb|size|large|boyut/i.test(message) ? "too_large" : "bad_request";
  if (status === 413) return "too_large";
  if (status === 403 || status === 402) return "no_credit";
  if (status === 429) return "rate_limited";
  return "unknown";
}

/** Freya STT dosya sınırı. */
export const FREYA_MAX_BYTES = 15 * 1024 * 1024;

/** Dolgu kelimelerini koruması için STT prompt'u (proje.md 9.4). */
export const FILLER_PRESERVING_PROMPT = "Iıı, şey, yani, bu konuda, hani, aslında, ee, şimdi şöyle söyleyeyim, ıı, tamam mı.";
