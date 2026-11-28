// Yerel veritabanı: tek dosya SQLite (Node'un yerleşik node:sqlite modülü; ek paket ya da bulut hizmeti yok).
// Veri kurumun kendi sunucusunda kalır. Karnenin içeriği (konuşma, metrikler, değerlendirme) şifreli tutulur;
// açık sütunlarda yalnızca listeleme için gereken, kişiyi tanımlamayan özet bilgiler bulunur.
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncT } from "node:sqlite";
import { serverConfig } from "@/lib/config";

// node:sqlite deneysel olduğu için Node her açılışta uyarı basar; yalnızca bu uyarı susturulur.
const origEmit = process.emitWarning.bind(process);
process.emitWarning = ((warning: string | Error, ...rest: unknown[]) => {
  const msg = typeof warning === "string" ? warning : warning?.message;
  if (typeof msg === "string" && msg.includes("SQLite is an experimental feature")) return;
  return (origEmit as (...a: unknown[]) => void)(warning, ...rest);
}) as typeof process.emitWarning;
// Çalışma anında yüklenir: paketleyici (webpack) node:sqlite'ı çözmeye çalışmaz, uyarı filtresi de önce kurulur.
const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");

const SCHEMA_VERSION = 2;

const MIGRATIONS: Record<number, string> = {
  1: `
    CREATE TABLE sessions (
      id           TEXT PRIMARY KEY,
      owner        TEXT,              -- cihaz kimliğinin SHA-256 özeti; NULL = sahibi bilinmeyen eski kayıt (yalnız eğitmen görür)
      scenario_id  TEXT NOT NULL,
      mode         TEXT NOT NULL,
      input_mode   TEXT NOT NULL,
      created_at   TEXT NOT NULL,
      expires_at   TEXT NOT NULL,     -- saklama süresi dolunca kayıt kendiliğinden silinir
      approved     INTEGER NOT NULL DEFAULT 0,
      score        INTEGER,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      payload      TEXT NOT NULL      -- AES-256-GCM ile şifreli tam oturum (JSON)
    );
    CREATE INDEX sessions_owner ON sessions(owner, created_at);
    CREATE INDEX sessions_expires ON sessions(expires_at);

    CREATE TABLE consents (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      owner        TEXT NOT NULL,
      version      TEXT NOT NULL,     -- aydınlatma metninin sürümü
      processing   INTEGER NOT NULL,  -- kayıt ve işleme (açık rıza)
      transfer     INTEGER NOT NULL,  -- yurt dışına aktarım (açık rıza, ayrı onay)
      granted_at   TEXT NOT NULL,
      withdrawn_at TEXT
    );
    CREATE INDEX consents_owner ON consents(owner);

    CREATE TABLE access_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      actor      TEXT NOT NULL,       -- "sahibi" ya da "egitmen:<ad>"
      action     TEXT NOT NULL,       -- goruntuleme | indirme | onay | silme | asistan
      at         TEXT NOT NULL
    );
    CREATE INDEX access_log_session ON access_log(session_id, at);
  `,
  // 2: eski JSON aktarımının kalıcı kaydı (silinen karne dosyadan geri gelmesin) + erişim kaydı saklama süresi için dizin.
  2: `
    CREATE TABLE legacy_imports (
      id          TEXT PRIMARY KEY,  -- data/sessions/*.json içindeki oturum kimliği
      imported_at TEXT NOT NULL
    );
    INSERT OR IGNORE INTO legacy_imports (id, imported_at) SELECT id, created_at FROM sessions WHERE owner IS NULL;
    CREATE INDEX access_log_at ON access_log(at);
  `,
};

const cache = new Map<string, DatabaseSyncT>();

export function dbPath(): string {
  return path.resolve(process.cwd(), serverConfig.dbPath());
}

/** Veritabanını açar (yoksa oluşturur) ve şemayı günceller. Yol başına tek bağlantı. */
export function getDb(): DatabaseSyncT {
  const file = dbPath();
  let db = cache.get(file);
  if (db) return db;
  mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;");
  const current = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  for (let v = current + 1; v <= SCHEMA_VERSION; v++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[v] ?? "");
      db.exec(`PRAGMA user_version = ${v}`);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  cache.set(file, db);
  return db;
}

/** Testler için: açık bağlantıları kapatır. */
export function closeAllDbs() {
  for (const db of cache.values()) db.close();
  cache.clear();
}
