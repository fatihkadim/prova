// Kayıtların şifrelenmesi (KVKK m.12: veri güvenliği). AES-256-GCM: hem gizlilik hem bütünlük
// (dosya kurcalanırsa çözme başarısız olur). Anahtar yalnızca .env'de: DATA_ENCRYPTION_KEY (32 bayt, base64).
// Anahtarı üretmek için: npm run data-key  (anahtarı ekrana yazmaz, doğrudan .env'e ekler).
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

const PREFIX = "v1:";

export class MissingKeyError extends Error {
  constructor() {
    super("DATA_ENCRYPTION_KEY tanımlı değil. Anahtarı üretmek için: npm run data-key (ardından sunucuyu yeniden başlatın).");
    this.name = "MissingKeyError";
  }
}

function key(): Buffer {
  const raw = process.env.DATA_ENCRYPTION_KEY?.trim();
  if (!raw) throw new MissingKeyError();
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("DATA_ENCRYPTION_KEY 32 baytlık base64 olmalı (npm run data-key ile üretin).");
  return k;
}

/**
 * Ana anahtardan amaca özel alt anahtar türetir (HMAC-SHA256). Aynı anahtar şifreleme ve imza için
 * doğrudan kullanılmaz; "rol", "karne-mührü" gibi her amaç kendi alt anahtarını alır.
 */
export function deriveKey(purpose: string): Buffer {
  return createHmac("sha256", key()).update(`prova:${purpose}:v1`).digest();
}

/** Metni şifreler: "v1:" + base64(iv[12] | etiket[16] | şifreli metin). */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}

export function decrypt(token: string): string {
  if (!token.startsWith(PREFIX)) throw new Error("Bilinmeyen şifre biçimi");
  const buf = Buffer.from(token.slice(PREFIX.length), "base64");
  if (buf.length < 28) throw new Error("Şifreli kayıt bozuk");
  // Etiket uzunluğu sabitlenir: kısaltılmış (zayıf) GCM etiketleri kabul edilmez.
  const d = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}

/**
 * Cihaz kimliğinin veritabanında tutulan özeti. Çerezin kendisi saklanmaz:
 * veritabanı dosyası ele geçse bile ondan çerez üretilip başkasının karnesi açılamaz.
 */
export function ownerHash(deviceId: string): string {
  return createHash("sha256").update(`prova-cihaz:${deviceId}`).digest("hex");
}

export function newDeviceId(): string {
  return randomBytes(24).toString("base64url");
}
