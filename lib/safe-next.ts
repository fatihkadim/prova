// Rıza ekranından sonra dönülecek adres: yalnızca bu sitenin içindeki bir yol olabilir (açık yönlendirme açığı olmasın).
// "/\evil.com", "/%09/evil.com" gibi tarayıcının başka siteye çevirdiği biçimler, URL'i ayrıştırıp kökeni
// karşılaştırarak reddedilir; geçerliyse yalnızca yol + sorgu + parça döner.

const BASE = "http://prova.invalid";

export function safeNext(next: string | null | undefined, fallback = "/"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 2000) return fallback;
  // Yalnızca tek eğik çizgiyle başlayan göreli yol; ters eğik çizgi ve kontrol karakterleri hiç kabul edilmez.
  if (!next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(next)) return fallback;
  let u: URL;
  try {
    u = new URL(next, BASE);
  } catch {
    return fallback;
  }
  if (u.origin !== BASE) return fallback;
  return u.pathname + u.search + u.hash;
}
