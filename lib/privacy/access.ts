// Karnenin içeriğini gösteren her sayfa bu kapıdan geçer: yetki kontrolü + erişim kaydı (KVKK: hesap verebilirlik).
import { loadSessionRecord, logAccess, type SessionRecord } from "@/lib/storage";
import { actorLabel, canView, type Viewer } from "@/lib/privacy/consent";

/** Karneyi görüntülemek için açar: göremeyene null (var olduğu da sızmasın); görebilene kaydı yazıp döner. */
export async function openSessionForView(viewer: Viewer, sessionId: string): Promise<SessionRecord | null> {
  const rec = await loadSessionRecord(sessionId);
  if (!rec || !canView(viewer, sessionId, rec.owner)) return null;
  logAccess(rec.session.id, actorLabel(viewer, rec.owner), "goruntuleme");
  return rec;
}
