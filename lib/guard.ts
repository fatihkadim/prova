// API kapıları: istek gövdesi boyut sınırı, açık rıza şartı ve kullanım sınırları (cihaz başına + toplam).
// Ücretli sağlayıcıya (LLM, ses, yazıya çevirme) giden her uç bu kapıdan geçer.
// Not: rıza herkesin alabileceği bir şeydir; cihaz başı sınır tek başına yetmez, asıl maliyet tavanı "toplam" sınırdır.
import { NextResponse } from "next/server";
import { activeConsent, viewerFromCookieHeader, type Viewer } from "@/lib/privacy/consent";
import { rateLimit, rateLimitFull } from "@/lib/rate-limit";
import { serverConfig } from "@/lib/config";

const HOUR = 3_600_000;

export type GuardedFeature =
  | "character" | "evaluate" | "coach" | "director" | "tts" | "transcribe" | "realtime" | "antrenor"
  | "session-save" | "consent" | "scenario-write" | "cv" | "scenario-generate";

/** Saatlik sınırlar: cihaz başına ve tüm kullanıcılar için toplam. PAID_RATE_SCALE ile topluca ölçeklenir. */
export const LIMITS: Record<GuardedFeature, { perDevice: number; global: number }> = {
  character: { perDevice: 400, global: 6000 },
  coach: { perDevice: 400, global: 6000 },
  director: { perDevice: 400, global: 6000 },
  tts: { perDevice: 400, global: 6000 },
  transcribe: { perDevice: 30, global: 600 },
  evaluate: { perDevice: 20, global: 400 },
  realtime: { perDevice: 30, global: 600 },
  antrenor: { perDevice: 30, global: 600 },
  "session-save": { perDevice: 30, global: 600 },
  consent: { perDevice: 20, global: 1000 },
  "scenario-write": { perDevice: 60, global: 300 },
  cv: { perDevice: 20, global: 400 },
  "scenario-generate": { perDevice: 10, global: 200 },
};

function limitsFor(feature: GuardedFeature) {
  const scale = serverConfig.paidRateScale();
  const l = LIMITS[feature];
  return { perDevice: Math.max(1, Math.round(l.perDevice * scale)), global: Math.max(1, Math.round(l.global * scale)) };
}

function tooMany(retryAfterSec: number) {
  return NextResponse.json(
    { error: "Çok fazla istek. Lütfen biraz sonra tekrar deneyin." },
    { status: 429, headers: { "retry-after": String(retryAfterSec) } },
  );
}

/**
 * Kullanım sınırını uygular: önce toplam ve cihaz sınırı sayılmadan denetlenir, ikisi de uygunsa ikisi birden sayılır.
 * deviceKey yoksa (ör. rıza öncesi) yalnızca toplam sınır uygulanır.
 */
export function limitUsage(feature: GuardedFeature, deviceKey: string | null): NextResponse | null {
  const { perDevice, global } = limitsFor(feature);
  const gKey = `${feature}:hepsi`;
  const dKey = deviceKey ? `${feature}:cihaz:${deviceKey}` : null;
  const wait = Math.max(rateLimitFull(gKey, global, HOUR), dKey ? rateLimitFull(dKey, perDevice, HOUR) : 0);
  if (wait > 0) return tooMany(wait);
  rateLimit(gKey, global, HOUR);
  if (dKey) rateLimit(dKey, perDevice, HOUR);
  return null;
}

/** Ücretli uç kapısı: geçerli açık rıza + kullanım sınırı. Geçerse isteği yapanı döner. */
export function paidGate(req: Request, feature: GuardedFeature): { viewer: Viewer } | { response: NextResponse } {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (!viewer.owner || !activeConsent(viewer.owner)) {
    return { response: NextResponse.json({ error: "Bu özellik için önce aydınlatma metnini okuyup açık rıza vermeniz gerekiyor." }, { status: 403 }) };
  }
  const limited = limitUsage(feature, viewer.owner);
  if (limited) return { response: limited };
  return { viewer };
}

export class BodyTooLargeError extends Error {}

/**
 * JSON gövdesini en fazla maxBytes okuyarak ayrıştırır; büyükse BodyTooLargeError, bozuksa null.
 * Gövde parça parça okunur: sınır aşılınca okuma kesilir, tamamı belleğe alınmaz.
 */
export async function readJsonLimited(req: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > maxBytes) throw new BodyTooLargeError();
  if (!req.body) return null;
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}

export const tooLarge = () => NextResponse.json({ error: "İstek çok büyük." }, { status: 413 });

/** readJsonLimited + 413 yanıtı: { body } ya da { response }. */
export async function jsonBody(req: Request, maxBytes: number): Promise<{ body: unknown } | { response: NextResponse }> {
  try {
    return { body: await readJsonLimited(req, maxBytes) };
  } catch (e) {
    if (e instanceof BodyTooLargeError) return { response: tooLarge() };
    throw e;
  }
}

/** Bir değerin JSON metni en fazla max karakter mi (metrik/değerlendirme gibi serbest alanlar için). */
export const jsonSizeAtMost = (max: number) => (v: unknown) => {
  try {
    return JSON.stringify(v).length <= max;
  } catch {
    return false;
  }
};
