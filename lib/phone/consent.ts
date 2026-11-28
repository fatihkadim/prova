// Telefon görüşmesinin başındaki sözlü aydınlatma + açık rıza (KVKK m.5, m.9, m.10).
// Arayan web'deki onay ekranını görmediği için rıza telefonda, konuşmadan önce alınır:
// "evet" (ya da 1 tuşu) → konuşma başlar; "hayır" (ya da 2 tuşu) / cevapsızlık → kibarca kapatılır.

/** Görüşme başında sistem sesiyle okunur. Kısa tutuldu: telefonda uzun metin dinlenmiyor. */
export const PHONE_NOTICE =
  "Merhaba, burası Prova iletişim provası. Birazdan yapay zekâyla bir canlandırma konuşması yapacaksınız. " +
  "Ses kaydınız tutulmaz; konuşmanın yazıya dökülmüş hâli karne için işlenir, yazıya çevirme ve karakterin cevapları için yurt dışındaki yapay zekâ hizmetine gönderilir. " +
  "Ayrıntılar prova sitesindeki aydınlatma metninde. Kabul ediyorsanız evet deyin ya da bire basın.";

export const PHONE_NOTICE_REPEAT = "Devam etmek için evet deyin ya da bire basın. İstemiyorsanız hayır deyin.";
export const PHONE_DECLINED = "Anlaşıldı, hiçbir bilgi kaydedilmedi. İyi günler.";
export const PHONE_ACCEPTED = "Teşekkürler. Bağlıyorum.";
export const PHONE_GOODBYE_TIME = "Süremiz doldu. Karneniz hazırlanıyor, teşekkürler.";
export const PHONE_BUSY_NOTE = "Hat meşgul";

export type ConsentReply = "evet" | "hayir" | null;

const norm = (s: string) =>
  s.toLocaleLowerCase("tr-TR").normalize("NFC").replace(/[.,!?;:'"…]/g, " ").replace(/\s+/g, " ").trim();

// \b Türkçe harflerde (ı, ş…) çalışmıyor: kelime sınırı boşlukla tanımlanır.
const words = (list: string[]) => new RegExp(`(?:^|\\s)(?:${list.join("|")})(?=\\s|$)`);
const NO = words(["hayır", "hayir", "istemiyorum", "kabul etmiyorum", "etmiyorum", "onaylamıyorum", "vazgeç", "vazgeçtim"]);
const YES = words(["evet", "kabul", "kabul ediyorum", "onaylıyorum", "onay", "tamam", "olur", "peki", "tabii", "tabi", "elbette", "uygun"]);

/** Sözlü cevabı sınıflar. Hem "evet" hem "hayır" geçiyorsa (ör. "hayır, evet değil") temkinli: hayır. */
export function classifyConsentReply(text: string): ConsentReply {
  const t = norm(text);
  if (!t) return null;
  if (NO.test(t)) return "hayir";
  if (YES.test(t)) return "evet";
  return null;
}

/** Tuşlama: 1 = kabul, 2 = ret, diğerleri yok sayılır. */
export function classifyDtmf(tone: string): ConsentReply {
  if (tone === "1") return "evet";
  if (tone === "2") return "hayir";
  return null;
}

/**
 * Arayan numarası kişisel veridir: sunucuya gönderilmez, kaydedilmez; ekranda yalnızca son iki hanesi görünür.
 * Dahili numaraları (kısa) olduğu gibi gösterilebilir.
 */
export function maskCaller(user: string | undefined | null): string {
  const digits = (user ?? "").replace(/\D/g, "");
  if (!digits) return "Bilinmeyen arayan";
  if (digits.length <= 5) return `Dahili ${digits}`;
  return `•••• ${digits.slice(-2)}`;
}

/** Telefonu açan karakterin ilk sözü (Zor Konuşma ve Satış'ta telefonu karakter açar). */
export function phoneOpening(characterName: string, mode: string): string {
  if (mode === "satis") return `Alo, ${characterName} ben, buyurun?`;
  return "Alo? Efendim?";
}
