// Sunucu bileşenlerinde (sayfalar) isteği yapanı okur.
import { cookies } from "next/headers";
import { viewerFromCookieHeader, type Viewer } from "@/lib/privacy/consent";

export async function getViewer(): Promise<Viewer> {
  const c = await cookies();
  return viewerFromCookieHeader(c.getAll().map((x) => `${x.name}=${encodeURIComponent(x.value)}`).join("; "));
}
