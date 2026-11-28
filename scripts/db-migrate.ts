// Eski düz metin JSON oturumlarını (data/sessions/*.json) şifreli veritabanına aktarır.
// Kullanım: npm run db:migrate                 → yalnızca aktarır
//           npm run db:migrate -- --delete-json → aktarır, veritabanında olduğu doğrulanan JSON dosyalarını siler
import { promises as fs } from "node:fs";
import path from "node:path";
import { importLegacySessions, loadSession } from "@/lib/storage";
import { dbPath } from "@/lib/db";

const del = process.argv.includes("--delete-json");
const { imported, files } = await importLegacySessions();
console.log(`${imported} oturum aktarıldı → ${dbPath()}`);
if (del) {
  let removed = 0;
  for (const f of files) {
    const id = path.basename(f, ".json");
    if (await loadSession(id)) {
      await fs.rm(f);
      removed++;
    } else {
      console.warn(`Veritabanında yok, silinmedi: ${f}`);
    }
  }
  console.log(`${removed} düz metin JSON dosyası silindi.`);
} else if (files.length) {
  console.log(`Düz metin kopyalar hâlâ duruyor (${files.length} dosya). Silmek için: npm run db:migrate -- --delete-json`);
}
