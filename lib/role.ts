// Şifresiz rol seçimi (deneme sürümü): öğrenci ya da eğitmen. Bu bir güvenlik önlemi DEĞİLDİR;
// yalnızca ekranda kimin ne göreceğini düzenler. Rol ve eğitmen adı çerezde tutulur.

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

/** Tarayıcıda rolü kaydeder (1 yıl). */
export function saveRole(role: Role, name = "") {
  const age = 60 * 60 * 24 * 365;
  document.cookie = `${ROLE_COOKIE}=${role}; path=/; max-age=${age}; samesite=lax`;
  document.cookie = `${NAME_COOKIE}=${encodeURIComponent(role === "egitmen" ? name.trim().slice(0, 60) : "")}; path=/; max-age=${age}; samesite=lax`;
}
