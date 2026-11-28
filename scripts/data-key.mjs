// DATA_ENCRYPTION_KEY üretir ve .env'e ekler. Anahtar ekrana YAZILMAZ.
// Kullanım: npm run data-key        (zaten varsa dokunmaz)
// UYARI: Anahtar kaybolursa şifreli karneler açılamaz. .env'in güvenli bir yedeğini alın; anahtar paylaşılmaz/pushlanmaz.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, appendFileSync } from "node:fs";

const file = ".env";
const text = existsSync(file) ? readFileSync(file, "utf8") : "";
if (/^\s*DATA_ENCRYPTION_KEY\s*=\s*\S+/m.test(text)) {
  console.log("DATA_ENCRYPTION_KEY zaten .env içinde; değiştirilmedi.");
  process.exit(0);
}
const line = `DATA_ENCRYPTION_KEY=${randomBytes(32).toString("base64")}   # karne şifreleme anahtarı — kaybolursa kayıtlar açılamaz, yedekleyin\n`;
appendFileSync(file, (text && !text.endsWith("\n") ? "\n" : "") + line);
console.log("DATA_ENCRYPTION_KEY .env dosyasına eklendi (değer gösterilmez). Dev sunucusunu yeniden başlatın.");
