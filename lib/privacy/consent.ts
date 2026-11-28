// Açık rıza kayıtları (KVKK m.5/m.6/m.9) ve karne erişim kuralları.
// Cihaz kimliği httpOnly çerezde; veritabanında yalnızca özeti (ownerHash) tutulur.
import { getDb } from "@/lib/db";
import { ownerHash } from "@/lib/privacy/crypto";
import type { RoleInfo } from "@/lib/role";
import { authRole } from "@/lib/role-auth";
import { DEMO_SESSION_ID } from "@/lib/storage";

export const DEVICE_COOKIE = "prova-cihaz";
/** Aydınlatma metni değişince sürüm artırılır; eski sürüme verilen rıza yeniden istenir. */
export const CONSENT_VERSION = "2026-11-28c"; // c: ayrıntılı aydınlatma metni (/kvkk), yurt dışı aktarım riskleri, yapay zekâ ajanları

export interface ConsentRecord { version: string; processing: boolean; transfer: boolean; grantedAt: string }

export function readCookie(header: string | null | undefined, name: string): string | null {
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) {
      const v = part.slice(i + 1).trim();
      return /^[A-Za-z0-9_-]{16,128}$/.test(v) ? v : null;
    }
  }
  return null;
}

export function recordConsent(owner: string, c: { processing: boolean; transfer: boolean }) {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare("UPDATE consents SET withdrawn_at = ? WHERE owner = ? AND withdrawn_at IS NULL").run(now, owner);
  db.prepare("INSERT INTO consents (owner, version, processing, transfer, granted_at) VALUES (?, ?, ?, ?, ?)")
    .run(owner, CONSENT_VERSION, c.processing ? 1 : 0, c.transfer ? 1 : 0, now);
}

/** Geçerli (geri çekilmemiş, güncel sürüm, iki onay da verilmiş) rıza; yoksa null. */
export function activeConsent(owner: string | null): ConsentRecord | null {
  if (!owner) return null;
  const r = getDb().prepare(
    "SELECT version, processing, transfer, granted_at FROM consents WHERE owner = ? AND withdrawn_at IS NULL ORDER BY id DESC LIMIT 1",
  ).get(owner) as { version: string; processing: number; transfer: number; granted_at: string } | undefined;
  if (!r || r.version !== CONSENT_VERSION || !r.processing || !r.transfer) return null;
  return { version: r.version, processing: true, transfer: true, grantedAt: r.granted_at };
}

export function withdrawConsent(owner: string) {
  getDb().prepare("UPDATE consents SET withdrawn_at = ? WHERE owner = ? AND withdrawn_at IS NULL").run(new Date().toISOString(), owner);
}

/** İsteği yapan: rolü ve (varsa) cihaz özeti. */
export interface Viewer extends RoleInfo { owner: string | null }

export function viewerFromCookieHeader(header: string | null | undefined): Viewer {
  const device = readCookie(header, DEVICE_COOKIE);
  return { ...authRole(header), owner: device ? ownerHash(device) : null };
}

/** Karneyi görebilir mi: demo herkese açık; eğitmen hepsini; kullanıcı yalnızca kendi cihazında yaptıklarını. */
export function canView(v: Viewer, sessionId: string, owner: string | null): boolean {
  if (sessionId === DEMO_SESSION_ID) return true;
  if (v.role === "egitmen") return true;
  return owner !== null && owner === v.owner;
}

/** Erişim kaydında görünecek ad. */
export function actorLabel(v: Viewer, owner: string | null): string {
  if (v.owner && v.owner === owner) return "sahibi";
  if (v.role === "egitmen") return `egitmen:${v.name || "Eğitmen"}`;
  return "bilinmeyen";
}
