// "Beni ara" için Türkiye telefon numarasını santralin beklediği biçime (90 ile başlayan, 12 hane) çevirir.
// Geçersizse null. Numara yalnızca aramayı başlatmak için santrale gider; kaydedilmez, loglanmaz.

/** 0532 123 45 67, 532 123 45 67, +90 532…, 90532…, 0212… → "905321234567" / "902121234567". */
export function toSantralNumber(input: string): string | null {
  let d = (input ?? "").replace(/[\s()+\-.]/g, "");
  if (!/^\d+$/.test(d)) return null;
  if (d.startsWith("0090")) d = d.slice(4);
  else if (d.startsWith("90") && d.length === 12) d = d.slice(2);
  else if (d.startsWith("0")) d = d.slice(1);
  // Ulusal numara: 10 hane; cep 5xx, sabit 2xx/3xx/4xx. 0850/0800/0900 gibi özel ve ücretli hatlar aranmaz.
  if (!/^[2-5]\d{9}$/.test(d)) return null;
  return `90${d}`;
}

/** Ekranda gösterim: yalnızca son iki hane. */
export function maskNumber(n: string): string {
  return `•••• ${n.slice(-2)}`;
}
