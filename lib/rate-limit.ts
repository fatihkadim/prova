// Basit, süreç içi kayan pencere sınırlayıcı: ücretli çağrıları (karakter, değerlendirme, ses, ajanlar) ve
// kayıt/rıza uçlarını kötüye kullanıma karşı sınırlar. Bir yetki kontrolü değil, maliyet ve kapasite sigortasıdır.
// Tek sunuculu kurulum içindir; birden çok sunucuda ortak bir depo (ör. Redis) gerekir.
const buckets = new Map<string, number[]>();
/** Anahtar sayısı sınırı: sınırsız yeni cihaz kimliği üretilerek belleğin şişirilmesi önlenir. */
const MAX_KEYS = 20_000;

function prune(now: number, windowMs: number) {
  for (const [k, hits] of buckets) {
    if (hits.length === 0 || now - hits[hits.length - 1]! >= windowMs) buckets.delete(k);
  }
  // Hâlâ çoksa en eski eklenenleri at (Map ekleme sırasını korur).
  for (const k of buckets.keys()) {
    if (buckets.size <= MAX_KEYS * 0.9) break;
    buckets.delete(k);
  }
}

export function rateLimit(key: string, max: number, windowMs: number, now = Date.now()): { ok: boolean; retryAfterSec: number } {
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - hits[0]!)) / 1000)) };
  }
  hits.push(now);
  if (!buckets.has(key) && buckets.size >= MAX_KEYS) prune(now, windowMs);
  buckets.set(key, hits);
  return { ok: true, retryAfterSec: 0 };
}

/** Sayacı artırmadan sınırın dolu olup olmadığına bakar (birden çok sınırı birlikte denetlemek için). */
export function rateLimitFull(key: string, max: number, windowMs: number, now = Date.now()): number {
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  return hits.length >= max ? Math.max(1, Math.ceil((windowMs - (now - hits[0]!)) / 1000)) : 0;
}

export function resetRateLimitsForTests() {
  buckets.clear();
}

export function rateLimitKeyCountForTests(): number {
  return buckets.size;
}
