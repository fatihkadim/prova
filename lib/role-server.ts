import { cookies } from "next/headers";
import type { RoleInfo } from "@/lib/role";
import { authRole } from "@/lib/role-auth";

/** Sunucu bileşenlerinde geçerli rolü okur (eğitmen yalnızca imzalı çerezle). */
export async function getRole(): Promise<RoleInfo> {
  const c = await cookies();
  return authRole(c.getAll().map((x) => `${x.name}=${encodeURIComponent(x.value)}`).join("; "));
}
