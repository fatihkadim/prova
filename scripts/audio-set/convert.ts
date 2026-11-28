// Telefondan gelen kayıt adlarını ses seti adına çevirir (iPhone Ses Notları vb.).
// "Fillers heavy Ayşe.m4a" → "fillers-heavy_ayse". Dönüştürmenin kendisi scripts/convert-audio.ts'de (ffmpeg).
import { AUDIO_BASES } from "./texts";

const TR_TO_ASCII: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

/** Dönüştürülecek ses uzantıları (küçük harf). */
export const AUDIO_INPUT_EXTS = ["m4a", "mp3", "aac", "caf", "wav", "ogg", "opus", "amr", "3gp", "mp4"] as const;

/** Paylaşımda eklenen çift uzantıyı atar: "noisy-fatih.m4a" (dosya "noisy-fatih.m4a.mp4") → "noisy-fatih". */
function stripInnerExt(stem: string): string {
  const m = /\.([a-z0-9]{2,4})$/i.exec(stem);
  return m && (AUDIO_INPUT_EXTS as readonly string[]).includes(m[1]!.toLowerCase()) ? stem.slice(0, m.index) : stem;
}

export type NormalizedName = { ok: true; stem: string } | { ok: false; reason: string };

/** Dosya adının uzantısız kısmını <kayıt>_<kişi> biçimine getirir. */
export function normalizeRecordingStem(raw: string): NormalizedName {
  const ascii = stripInnerExt(raw)
    .normalize("NFC")
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşüâîû]/g, (c) => TR_TO_ASCII[c] ?? c)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  const dashed = ascii.trim().replace(/[\s_.\-]+/g, "-");
  if (dashed === "zk-demo") return { ok: true, stem: "zk-demo" };
  // En uzun kayıt adı önce: "fillers-heavy" "fillers"tan önce denensin (ileride çakışma olursa).
  const bases = [...AUDIO_BASES].sort((a, b) => b.length - a.length);
  const base = bases.find((b) => dashed.startsWith(`${b}-`));
  if (!base) {
    return { ok: false, reason: `kayıt adı tanınmadı; ad şöyle başlamalı: ${AUDIO_BASES.join(", ")}` };
  }
  const person = dashed.slice(base.length + 1);
  if (!/^[a-z0-9]+$/.test(person)) {
    return {
      ok: false,
      reason: person.includes("-")
        ? `kişi adı tek kelime olmalı ("${person}"); sondaki " 2" gibi ekleri silin`
        : `kişi adı yalnız harf/rakam olmalı ("${person}")`,
    };
  }
  return { ok: true, stem: `${base}_${person}` };
}

/** ffmpeg argümanları: 16 kHz, mono, 16-bit PCM WAV; meta veri yok. */
export function ffmpegArgs(input: string, output: string): string[] {
  return ["-hide_banner", "-loglevel", "error", "-y", "-i", input, "-map_metadata", "-1", "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", output];
}
