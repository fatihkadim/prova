// Rol girişi. Kullanıcı (öğrenci) rolü serbesttir. Eğitmen rolü sunucuda doğrulanır:
// INSTRUCTOR_PASSWORD tanımlıysa şifre istenir; tanımlı değilse yalnız geliştirme ortamında şifresiz girilir,
// üretimde eğitmen girişi kapalıdır. Eğitmen yetkisi imzalı, httpOnly "prova-egitmen" çerezinde taşınır.
import { NextResponse } from "next/server";
import { z } from "zod";
import { NAME_COOKIE, ROLE_COOKIE } from "@/lib/role";
import { INSTRUCTOR_COOKIE, INSTRUCTOR_MAX_AGE_SEC, checkInstructorPassword, instructorLoginMode, signInstructor } from "@/lib/role-auth";
import { rateLimit, rateLimitFull } from "@/lib/rate-limit";
import { jsonBody } from "@/lib/guard";

export const runtime = "nodejs";

const YEAR = 60 * 60 * 24 * 365;
const HOUR = 3_600_000;
/**
 * Yanlış şifre sınırları (saatlik). İstemci başına sınır kaba kuvveti yavaşlatır ve bir kişinin
 * herkesi kilitlemesini zorlaştırır; toplam sınır, istemci kimliğini değiştiren saldırgana karşı tavandır.
 */
const FAIL_MAX_CLIENT = 10;
const FAIL_MAX_TOTAL = 300;
const BODY_MAX = 4096;

/** Yanlış denemeleri sayarken istemcinin anahtarı: vekil sunucunun eklediği ilk IP, yoksa ortak bir anahtar. */
function clientKey(req: Request): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "bilinmiyor";
  return ip.slice(0, 64);
}

const BodySchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("ogrenci") }),
  z.object({ role: z.literal("egitmen"), name: z.string().trim().min(1).max(60), password: z.string().max(200).default("") }),
]);

function secureFlag(req: Request): boolean {
  return process.env.NODE_ENV === "production" || new URL(req.url).protocol === "https:";
}

/** GET → eğitmen girişinin durumu (giriş ekranı şifre kutusunu göstermek için). */
export async function GET() {
  return NextResponse.json({ instructor: instructorLoginMode() });
}

export async function POST(req: Request) {
  const read = await jsonBody(req, BODY_MAX);
  if ("response" in read) return read.response;
  const parsed = BodySchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const secure = secureFlag(req);
  const res = NextResponse.json({ ok: true, role: parsed.data.role });
  const base = { path: "/", sameSite: "lax" as const, secure };

  if (parsed.data.role === "ogrenci") {
    res.cookies.set(ROLE_COOKIE, "ogrenci", { ...base, maxAge: YEAR });
    res.cookies.set(NAME_COOKIE, "", { ...base, maxAge: 0 });
    res.cookies.set(INSTRUCTOR_COOKIE, "", { ...base, httpOnly: true, maxAge: 0 });
    return res;
  }

  const mode = instructorLoginMode();
  if (mode === "kapali") {
    return NextResponse.json({ error: "Eğitmen girişi kapalı: sunucuda eğitmen şifresi (INSTRUCTOR_PASSWORD) tanımlanmamış." }, { status: 403 });
  }
  if (mode === "sifreli") {
    // Yanlış şifre sınırları: istemci başına ve toplam. Doğru girişler sayılmaz.
    const totalKey = "role-login:yanlis";
    const clientFailKey = `role-login:yanlis:${clientKey(req)}`;
    const wait = Math.max(rateLimitFull(totalKey, FAIL_MAX_TOTAL, HOUR), rateLimitFull(clientFailKey, FAIL_MAX_CLIENT, HOUR));
    if (wait > 0) {
      return NextResponse.json({ error: "Çok fazla yanlış deneme. Lütfen biraz sonra tekrar deneyin." }, { status: 429, headers: { "retry-after": String(wait) } });
    }
    if (!checkInstructorPassword(parsed.data.password)) {
      rateLimit(totalKey, FAIL_MAX_TOTAL, HOUR);
      rateLimit(clientFailKey, FAIL_MAX_CLIENT, HOUR);
      return NextResponse.json({ error: "Eğitmen şifresi yanlış." }, { status: 401 });
    }
  }
  const name = parsed.data.name;
  res.cookies.set(ROLE_COOKIE, "egitmen", { ...base, maxAge: INSTRUCTOR_MAX_AGE_SEC });
  res.cookies.set(NAME_COOKIE, name, { ...base, maxAge: INSTRUCTOR_MAX_AGE_SEC });
  res.cookies.set(INSTRUCTOR_COOKIE, signInstructor(name), { ...base, httpOnly: true, maxAge: INSTRUCTOR_MAX_AGE_SEC });
  return res;
}
