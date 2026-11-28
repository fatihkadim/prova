// DATA_ENCRYPTION_KEY üretir ve .env'e yazar. Anahtar ekrana YAZILMAZ.
// Kullanım: npm run data-key   (geçerli bir anahtar zaten varsa dokunmaz)
// - Satır hiç yoksa sona ekler.
// - Satır var ama değeri boş/geçersizse (ör. .env.example'dan kopyalanmış "DATA_ENCRYPTION_KEY=   # açıklama")
//   o satırı yerinde doldurur; ikinci bir satır eklemez.
// UYARI: Anahtar kaybolursa şifreli karneler açılamaz. .env'in güvenli bir yedeğini alın; anahtar paylaşılmaz/pushlanmaz.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const file = ".env";
const text = existsSync(file) ? readFileSync(file, "utf8") : "";
const lines = text.split(/\r?\n/);
const isKeyLine = (l) => /^\s*DATA_ENCRYPTION_KEY\s*=/.test(l);
const valueOf = (l) => l.replace(/^\s*DATA_ENCRYPTION_KEY\s*=\s*/, "").replace(/\s+#.*$/, "").trim().replace(/^["']|["']$/g, "");
const valid = (v) => /^[A-Za-z0-9+/]{43}=$/.test(v) && Buffer.from(v, "base64").length === 32;

const keyLines = lines.map((l, i) => (isKeyLine(l) ? i : -1)).filter((i) => i >= 0);
if (keyLines.some((i) => valid(valueOf(lines[i])))) {
  if (keyLines.length > 1) console.warn(`Uyarı: .env içinde ${keyLines.length} DATA_ENCRYPTION_KEY satırı var; fazlalarını silin (değerleri gösterilmez).`);
  console.log("Geçerli bir DATA_ENCRYPTION_KEY zaten .env içinde; değiştirilmedi.");
  process.exit(0);
}

const line = `DATA_ENCRYPTION_KEY=${randomBytes(32).toString("base64")}   # karne şifreleme anahtarı — kaybolursa kayıtlar açılamaz, yedekleyin`;
if (keyLines.length > 0) {
  lines[keyLines[0]] = line; // boş/geçersiz satırı yerinde doldur
  for (const i of keyLines.slice(1).reverse()) lines.splice(i, 1);
  writeFileSync(file, lines.join("\n"));
  console.log("Boş/geçersiz DATA_ENCRYPTION_KEY satırı dolduruldu (değer gösterilmez). Dev sunucusunu yeniden başlatın.");
} else {
  writeFileSync(file, text + (text && !text.endsWith("\n") ? "\n" : "") + line + "\n");
  console.log("DATA_ENCRYPTION_KEY .env dosyasına eklendi (değer gösterilmez). Dev sunucusunu yeniden başlatın.");
}
