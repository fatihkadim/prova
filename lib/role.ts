// Rol çerezleri: prova-rol / prova-ad yalnızca ekranda kimin girdiğini göstermek içindir (tarayıcıda okunur).
// Sunucu bu çerezlere tek başına güvenmez: eğitmen yetkisi imzalı, httpOnly "prova-egitmen" çerezindedir
// (lib/role-auth.ts). Çerezleri /api/role yazar.

export type Role = "ogrenci" | "egitmen";
export const ROLE_COOKIE = "prova-rol";
export const NAME_COOKIE = "prova-ad";

export interface RoleInfo { role: Role | null; name: string }

/** "a=1; b=2" biçimindeki çerez metninden rolü ve eğitmen adını okur. */
export function parseRole(cookieHeader: string | null | undefined): RoleInfo {
  const map = new Map<string, string>();
  for (const part of (cookieHeader ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    try {
      map.set(part.slice(0, i).trim(), decodeURIComponent(part.slice(i + 1).trim()));
    } catch { /* bozuk çerez */ }
  }
  const r = map.get(ROLE_COOKIE);
  const role: Role | null = r === "ogrenci" || r === "egitmen" ? r : null;
  return { role, name: role === "egitmen" ? (map.get(NAME_COOKIE) ?? "").slice(0, 60) : "" };
}
