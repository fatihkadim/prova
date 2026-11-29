// Kişisel veri maskeleme (KVKK m.4: ölçülülük / veri minimizasyonu).
// Kullanıcı provada gerçek bir hastanın TC kimlik no'sunu, telefonunu vb. söylerse bu bilgi
// dil modeline gönderilmeden ve kaydedilmeden önce maskelenir. İsimler maskelenmez (senaryo karakterleriyle karışır).

/** TC kimlik numarası resmî doğrulama kuralı (10. ve 11. hane kontrolü). */
export function isTcKimlik(digits: string): boolean {
  if (!/^[1-9]\d{10}$/.test(digits)) return false;
  const d = [...digits].map(Number) as [number, number, number, number, number, number, number, number, number, number, number];
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  if ((((odd * 7 - even) % 10) + 10) % 10 !== d[9]) return false;
  return d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10];
}

const RULES: { re: RegExp; label: string; check?: (m: string) => boolean; needs?: string }[] = [
  // Uzunlukları sınırlı parçalar + "@" ön denetimi: '@' içermeyen uzun bir kelime dizisinde
  // desenin her konumdan yeniden denenip karesel sürede çalışması (sunucuyu kilitlemesi) önlenir.
  { re: /(?<![\w.+-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,8}/g, label: "[E-POSTA]", needs: "@" },
  { re: /\bTR\s?\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi, label: "[IBAN]" },
  { re: /(?<!\d)[1-9](?:\s?\d){10}(?!\d)/g, label: "[TC KİMLİK]", check: (m) => isTcKimlik(m.replace(/\s/g, "")) },
  // 05xx xxx xx xx, +90 5xx…, 0 (5xx) … ; boşluk/tire/parantez serbest
  { re: /(?<!\d)(?:\+?90[\s-]?)?\(?0?5\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)/g, label: "[TELEFON]" },
];

export function maskPII(text: string): string {
  let out = text;
  for (const r of RULES) {
    if (r.needs && !out.includes(r.needs)) continue;
    out = out.replace(r.re, (m) => (!r.check || r.check(m) ? r.label : m));
  }
  return out;
}

/** Nesnedeki belirli metin alanlarını maskeler (ör. diyalog satırlarının text alanı). */
export function maskLines<T extends { text: string; original?: unknown }>(lines: T[]): T[] {
  return lines.map((l) => {
    const text = maskPII(l.text);
    // Elle düzeltilmiş satırda ses tanımanın ilk metni de saklanır: o da maskelenir.
    const original = typeof l.original === "string" ? maskPII(l.original) : l.original;
    return text === l.text && original === l.original ? l : { ...l, text, original };
  });
}
