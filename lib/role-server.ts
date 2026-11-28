import { cookies } from "next/headers";
import { NAME_COOKIE, ROLE_COOKIE, parseRole, type RoleInfo } from "@/lib/role";

/** Sunucu bileşenlerinde geçerli rolü okur. */
export async function getRole(): Promise<RoleInfo> {
  const c = await cookies();
  const parts = [ROLE_COOKIE, NAME_COOKIE].map((k) => {
    const v = c.get(k)?.value;
    return v !== undefined ? `${k}=${v}` : "";
  });
  return parseRole(parts.filter(Boolean).join("; "));
}
