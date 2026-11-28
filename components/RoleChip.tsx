"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { parseRole } from "@/lib/role";

const noop = () => () => {};

/** Üst çubukta kimin girdiğini gösterir; tıklayınca rol değiştirme ekranı açılır. */
export function RoleChip() {
  const cookie = useSyncExternalStore(noop, () => document.cookie, () => "");
  const { role, name } = parseRole(cookie);
  if (!role) return null;
  return (
    <Link href="/giris" className="chip text-sm" title="Rolü değiştir" data-testid="role-chip">
      {role === "egitmen" ? `${name || "Eğitmen"} · Eğitmen` : "Kullanıcı"}
    </Link>
  );
}
