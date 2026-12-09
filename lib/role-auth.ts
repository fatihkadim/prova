// Eğitmen yetkisinin sunucu tarafı doğrulaması. Yalnızca sunucuda kullanılır (node:crypto).
// prova-rol / prova-ad çerezleri ekranda kimin girdiğini göstermek içindir ve tarayıcıda değiştirilebilir;
// eğitmen yetkisi yalnızca sunucunun imzaladığı httpOnly "prova-egitmen" çerezinden gelir.
import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { deriveKey } from "@/lib/privacy/crypto";
import { parseRole, type RoleInfo } from "@/lib/role";
import { serverConfig } from "@/lib/config";

export const INSTRUCTOR_COOKIE = "prova-egitmen";
/** Eğitmen oturumu süresi: 30 gün; sonra yeniden giriş istenir. */
export const INSTRUCTOR_MAX_AGE_SEC = 60 * 60 * 24 * 30;

/**
 * İmza, eğitmen şifresinin özetini de kapsar: şifre değişince daha önce verilmiş bütün eğitmen çerezleri
 * geçersiz olur (çalınmış ya da eski bir çerez 30 gün boyunca geçerli kalmaz).
 */
function mac(name: string, exp: number): string {
  const pw = createHash("sha256").update(serverConfig.instructorPassword(), "utf8").digest("hex");
  return createHmac("sha256", deriveKey("egitmen-rolu")).update(`egitmen\n${exp}\n${name}\n${pw}`).digest("base64url");
}

/** İmzalı eğitmen çerezi değeri: base64url(ad).bitiş.imza */
export function signInstructor(name: string, now = Date.now()): string {
  const clean = name.trim().slice(0, 60);
  const exp = Math.floor(now / 1000) + INSTRUCTOR_MAX_AGE_SEC;
  return `${Buffer.from(clean, "utf8").toString("base64url")}.${exp}.${mac(clean, exp)}`;
}

/** Çerez metnindeki imzalı eğitmen çerezini doğrular; geçerliyse eğitmen adını döner. */
export function verifyInstructor(cookieHeader: string | null | undefined, now = Date.now()): string | null {
  let raw: string | null = null;
  for (const part of (cookieHeader ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === INSTRUCTOR_COOKIE) raw = part.slice(i + 1).trim();
  }
  if (!raw) return null;
  try { raw = decodeURIComponent(raw); } catch { return null; }
  const m = /^([A-Za-z0-9_-]{0,120})\.(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(raw);
  if (!m) return null;
  const name = Buffer.from(m[1]!, "base64url").toString("utf8");
  const exp = Number(m[2]);
  if (!Number.isFinite(exp) || exp * 1000 < now) return null;
  let want: Buffer;
  try {
    want = Buffer.from(mac(name, exp), "base64url");
  } catch {
    return null; // anahtar yok: kimse eğitmen sayılmaz
  }
  const got = Buffer.from(m[3]!, "base64url");
  return got.length === want.length && timingSafeEqual(got, want) ? name : null;
}

/**
 * Sunucunun güvendiği rol: eğitmen yalnızca imzalı çerez geçerliyse; ad da imzalı çerezden gelir.
 * "prova-rol=egitmen" yazıp imzası olmayan istek rolsüz sayılır.
 */
export function authRole(cookieHeader: string | null | undefined): RoleInfo {
  const shown = parseRole(cookieHeader);
  if (shown.role !== "egitmen") return shown;
  const name = verifyInstructor(cookieHeader);
  return name === null ? { role: null, name: "" } : { role: "egitmen", name };
}

/** Eğitmen girişinin durumu: şifreli, şifresiz (yalnız geliştirme) ya da kapalı (üretimde şifre tanımsız). */
export function instructorLoginMode(): "sifreli" | "sifresiz" | "kapali" {
  if (serverConfig.instructorPassword()) return "sifreli";
  return process.env.NODE_ENV === "production" ? "kapali" : "sifresiz";
}

/** Şifreyi sabit sürede karşılaştırır (özetler üzerinden; uzunluk sızmaz). */
export function checkInstructorPassword(given: string): boolean {
  const want = serverConfig.instructorPassword();
  if (!want) return false;
  const a = createHash("sha256").update(given, "utf8").digest();
  const b = createHash("sha256").update(want, "utf8").digest();
  return timingSafeEqual(a, b);
}
