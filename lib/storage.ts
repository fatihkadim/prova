// Oturum (karne) deposu: yerel SQLite, içerik AES-256-GCM ile şifreli (lib/db.ts, lib/privacy/crypto.ts).
// Açık sütunlar yalnızca listeleme özeti; konuşma metni, kelimeler, metrikler ve değerlendirme şifreli "payload"da.
// Sahiplik: owner = cihaz çerezinin SHA-256 özeti. Saklama süresi dolan kayıtlar her okumada silinir.
import { promises as fs } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import type { Session } from "@/lib/types";
import { serverConfig } from "@/lib/config";
import { systemScore } from "@/lib/self-rating";
import { getDb } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/privacy/crypto";

const ID_RE = /^[a-zA-Z0-9-]{4,64}$/;

export function isValidSessionId(id: string): boolean {
  return ID_RE.test(id);
}

export function newSessionId(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}${String(d.getSeconds()).padStart(2, "0")}`;
  // Tahmin edilemeyen son ek (kriptografik rastgele, 48 bit).
  return `${stamp}-${randomBytes(6).toString("hex")}`;
}

/** Kayıtlı demo oturumu (DEMO_REPLAY): kurgusal, kişisel veri içermez; dosyadan okunur, herkese açıktır. */
export const DEMO_SESSION_ID = "demo";
const DEMO_FILE = () => path.resolve(process.cwd(), "data/demo/demo.json");

export interface SessionSummary {
  id: string; scenarioId: string; mode: Session["mode"]; inputMode: Session["inputMode"]; createdAt: string; approved: boolean;
  /** Karnenin 1–5 sistem puanı (eğitmen düzeltmeleri dahil); puanlanacak adım yoksa null. */
  score: number | null;
  /** Son satırın zamanı (sn); diyalog boşsa 0. */
  durationSec: number;
  /** Kaydın kendiliğinden silineceği an. */
  expiresAt: string;
}

interface Row {
  id: string; owner: string | null; scenario_id: string; mode: string; input_mode: string; created_at: string;
  expires_at: string; approved: number; score: number | null; duration_sec: number; payload: string;
}

function summaryFromRow(r: Omit<Row, "payload" | "owner">): SessionSummary {
  return {
    id: r.id, scenarioId: r.scenario_id, mode: r.mode as Session["mode"], inputMode: r.input_mode as Session["inputMode"],
    createdAt: r.created_at, approved: r.approved === 1, score: r.score, durationSec: r.duration_sec, expiresAt: r.expires_at,
  };
}

function expiryFor(createdAt: string): string {
  const base = Number.isNaN(Date.parse(createdAt)) ? Date.now() : Date.parse(createdAt);
  return new Date(base + serverConfig.retentionDays() * 86_400_000).toISOString();
}

/**
 * Saklama süresi dolan karneleri siler (secure_delete açık: içerik diskten de silinir).
 * Erişim kayıtları karneden bağımsız saklanır (hesap verebilirlik: karne silinse de kimin ne yaptığı görünür);
 * kendi saklama süreleri (RETENTION_DAYS) dolunca silinir. Silinen karne sayısını döner.
 */
/** Saklama süresi dolunca yapılan otomatik silmenin erişim kaydındaki adı. */
export const SYSTEM_RETENTION_ACTOR = "sistem:saklama-suresi";

export function purgeExpired(now = new Date()): number {
  const db = getDb();
  const iso = now.toISOString();
  db.prepare("DELETE FROM access_log WHERE at < ?").run(new Date(now.getTime() - serverConfig.retentionDays() * 86_400_000).toISOString());
  const expired = db.prepare("SELECT id FROM sessions WHERE expires_at < ?").all(iso) as { id: string }[];
  const r = db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(iso);
  // Otomatik silme de kayda geçer (KVKK: kim, neyi, ne zaman sildi).
  for (const { id } of expired) logAccess(id, SYSTEM_RETENTION_ACTOR, "silme");
  return Number(r.changes);
}

let legacyImported = new Set<string>();

/**
 * Eski düz metin JSON oturumlarını (data/sessions/*.json) bir kez veritabanına şifreli aktarır.
 * Sahipleri bilinmediği için owner = NULL: yalnızca eğitmen görür. Dosyalar silinmez; silmek için: npm run db:migrate -- --delete-json
 */
export async function importLegacySessions(): Promise<{ imported: number; files: string[] }> {
  const dir = path.resolve(process.cwd(), serverConfig.sessionsDir());
  const key = `${dir}|${path.resolve(process.cwd(), serverConfig.dbPath())}`;
  if (legacyImported.has(key)) return { imported: 0, files: [] };
  legacyImported.add(key);
  let files: string[] = [];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json"));
  } catch {
    return { imported: 0, files: [] };
  }
  let imported = 0;
  const db = getDb();
  // Bir kez aktarılan kimlik bir daha aktarılmaz: silinen ya da süresi dolan karne dosyadan geri gelmez.
  const seen = db.prepare("SELECT 1 FROM legacy_imports WHERE id = ?");
  const exists = db.prepare("SELECT 1 FROM sessions WHERE id = ?");
  const mark = db.prepare("INSERT OR IGNORE INTO legacy_imports (id, imported_at) VALUES (?, ?)");
  for (const f of files) {
    try {
      const s = JSON.parse(await fs.readFile(path.join(dir, f), "utf8")) as Session;
      if (!s?.id || !isValidSessionId(s.id) || seen.get(s.id)) continue;
      mark.run(s.id, new Date().toISOString());
      if (exists.get(s.id)) continue;
      // Saklama süresi dosyadaki oluşturma zamanından sayılır; süresi dolmuşsa hiç aktarılmaz.
      if (Date.parse(expiryFor(s.createdAt)) < Date.now()) continue;
      writeSession(s, null, { keepExpiry: false });
      imported++;
    } catch { /* bozuk dosya: atla */ }
  }
  return { imported, files: files.map((f) => path.join(dir, f)) };
}

/** Testler için: eski kayıt aktarımını yeniden çalıştırılabilir yapar. */
export function resetLegacyImportForTests() {
  legacyImported = new Set();
}

function writeSession(s: Session, owner: string | null, opts: { keepExpiry: boolean }) {
  const db = getDb();
  const last = s.dialogue?.[s.dialogue.length - 1];
  const score = s.evaluation ? systemScore({ ...s.evaluation, ...(s.instructor?.edits ?? {}) }, s.metrics) : null;
  const prev = opts.keepExpiry ? (db.prepare("SELECT expires_at FROM sessions WHERE id = ?").get(s.id) as { expires_at: string } | undefined) : undefined;
  db.prepare(`
    INSERT INTO sessions (id, owner, scenario_id, mode, input_mode, created_at, expires_at, approved, score, duration_sec, payload)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      scenario_id = excluded.scenario_id, mode = excluded.mode, input_mode = excluded.input_mode,
      approved = excluded.approved, score = excluded.score, duration_sec = excluded.duration_sec, payload = excluded.payload
  `).run(
    s.id, owner, s.scenarioId, s.mode, s.inputMode ?? "text", s.createdAt, prev?.expires_at ?? expiryFor(s.createdAt),
    s.instructor?.approved ? 1 : 0, score, last ? Math.round(last.t / 1000) : 0, encrypt(JSON.stringify(s)),
  );
}

/** Yeni oturumu kaydeder. owner: cihaz özeti (ownerHash). Aynı id varsa sahibi değişmez. */
export async function saveSession(s: Session, owner: string | null = null): Promise<void> {
  await importLegacySessions();
  writeSession(s, owner, { keepExpiry: true });
}

/** Yeni karneyi yalnızca bu kimlik boşsa ekler (var olan kaydın üzerine yazılmaz). Eklendiyse true. */
export async function insertNewSession(s: Session, owner: string | null): Promise<boolean> {
  await importLegacySessions();
  if (s.id === DEMO_SESSION_ID || getDb().prepare("SELECT 1 FROM sessions WHERE id = ?").get(s.id)) return false;
  writeSession(s, owner, { keepExpiry: false });
  return true;
}

export interface SessionRecord { session: Session; owner: string | null; /** Demo için null. */ expiresAt: string | null }

export async function loadSessionRecord(id: string): Promise<SessionRecord | null> {
  if (!isValidSessionId(id)) return null;
  await importLegacySessions();
  purgeExpired();
  const row = getDb().prepare("SELECT owner, payload, expires_at FROM sessions WHERE id = ?").get(id) as Pick<Row, "owner" | "payload" | "expires_at"> | undefined;
  if (row) return { session: JSON.parse(decrypt(row.payload)) as Session, owner: row.owner, expiresAt: row.expires_at };
  if (id !== DEMO_SESSION_ID) return null;
  try {
    return { session: JSON.parse(await fs.readFile(DEMO_FILE(), "utf8")) as Session, owner: null, expiresAt: null };
  } catch {
    return null;
  }
}

export async function loadSession(id: string): Promise<Session | null> {
  return (await loadSessionRecord(id))?.session ?? null;
}

/** Listede en fazla gösterilecek karne (sayfa ve yanıt büyümesin). */
export const LIST_LIMIT = 1000;

/** Oturum özetleri, en yenisi üstte, en fazla LIST_LIMIT. owner verilirse yalnızca o cihazın kayıtları (undefined = hepsi). */
export async function listSessions(filter: { owner?: string | null } = {}): Promise<SessionSummary[]> {
  await importLegacySessions();
  purgeExpired();
  const cols = "id, scenario_id, mode, input_mode, created_at, expires_at, approved, score, duration_sec";
  const db = getDb();
  const rows = (filter.owner === undefined
    ? db.prepare(`SELECT ${cols} FROM sessions ORDER BY created_at DESC LIMIT ?`).all(LIST_LIMIT)
    : filter.owner === null
      ? []
      : db.prepare(`SELECT ${cols} FROM sessions WHERE owner = ? ORDER BY created_at DESC LIMIT ?`).all(filter.owner, LIST_LIMIT)) as Omit<Row, "payload" | "owner">[];
  return rows.map(summaryFromRow);
}

/**
 * Bir cihazın son karnelerini açar (kişisel antrenör için). Yalnızca sahibinin kendi istekleriyle çağrılır;
 * owner null ise hiçbir şey dönmez.
 */
export async function loadOwnerSessions(owner: string | null, limit = 30): Promise<Session[]> {
  if (!owner) return [];
  await importLegacySessions();
  purgeExpired();
  const rows = getDb()
    .prepare("SELECT payload FROM sessions WHERE owner = ? ORDER BY created_at DESC LIMIT ?")
    .all(owner, Math.max(1, Math.min(200, limit))) as Pick<Row, "payload">[];
  const out: Session[] = [];
  for (const r of rows) {
    try {
      out.push(JSON.parse(decrypt(r.payload)) as Session);
    } catch { /* çözülemeyen kayıt (anahtar değişmiş): atla */ }
  }
  return out;
}

export async function updateInstructor(id: string, instructor: NonNullable<Session["instructor"]>): Promise<Session | null> {
  // Demo herkese açık ve dosyadan okunur: veritabanına yazılıp herkesin gördüğü demo değiştirilemez.
  if (id === DEMO_SESSION_ID) return null;
  const rec = await loadSessionRecord(id);
  if (!rec) return null;
  const updated: Session = { ...rec.session, instructor };
  writeSession(updated, rec.owner, { keepExpiry: true });
  return updated;
}

/** Tek karneyi kalıcı olarak siler. Erişim kayıtları kalır (silme işleminin kendisi de kayda geçer); süreleri dolunca silinir. */
export function deleteSession(id: string): boolean {
  const r = getDb().prepare("DELETE FROM sessions WHERE id = ?").run(id);
  return Number(r.changes) > 0;
}

/** Bir cihazın bütün karnelerini siler (rıza geri çekilince). Silinen kayıt sayısını döner. */
export function deleteSessionsOf(owner: string): number {
  const db = getDb();
  const ids = db.prepare("SELECT id FROM sessions WHERE owner = ?").all(owner) as { id: string }[];
  for (const { id } of ids) {
    deleteSession(id);
    logAccess(id, "sahibi", "silme");
  }
  return ids.length;
}

export type AccessAction = "goruntuleme" | "indirme" | "onay" | "silme" | "asistan";
export interface AccessEntry { actor: string; action: AccessAction; at: string }

/** Kim, hangi karneye, ne zaman, ne yaptı (KVKK: hesap verebilirlik). */
export function logAccess(sessionId: string, actor: string, action: AccessAction) {
  if (sessionId === DEMO_SESSION_ID) return;
  getDb().prepare("INSERT INTO access_log (session_id, actor, action, at) VALUES (?, ?, ?, ?)").run(sessionId, actor.slice(0, 80), action, new Date().toISOString());
}

export function accessLog(sessionId: string, limit = 20): AccessEntry[] {
  return getDb().prepare("SELECT actor, action, at FROM access_log WHERE session_id = ? ORDER BY at DESC, id DESC LIMIT ?").all(sessionId, limit) as unknown as AccessEntry[];
}
