"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Kalıcı silme düğmesi. kind="session": tek karne; kind="all": rızayı geri çek + bu cihazın bütün karneleri.
 * Geri alınamaz olduğu için ikinci tıklamada onay ister.
 */
export function DeleteDataButton({ kind, sessionId, after = "/karneler" }: { kind: "session" | "all"; sessionId?: string; after?: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!armed) {
      setArmed(true);
      return;
    }
    setBusy(true);
    const url = kind === "all" ? "/api/consent" : `/api/sessions?id=${encodeURIComponent(sessionId ?? "")}`;
    const res = await fetch(url, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      setArmed(false);
      setError("Silinemedi, tekrar deneyin.");
      return;
    }
    router.replace(after);
    router.refresh();
  }

  const label = kind === "all" ? "Onayımı geri çek ve bütün karnelerimi sil" : "Bu karneyi sil";
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={run} disabled={busy} className={armed ? "btn-primary bg-red-700" : "btn-outline"} data-testid={kind === "all" ? "withdraw-consent" : "delete-session"}>
        {busy ? "Siliniyor…" : armed ? "Eminim, kalıcı olarak sil" : label}
      </button>
      {armed && !busy && (
        <button type="button" className="text-sm text-muted underline" onClick={() => setArmed(false)}>Vazgeç</button>
      )}
      {armed && !busy && <span className="text-sm text-muted">Bu işlem geri alınamaz.</span>}
      {error && <span className="text-sm text-amber-700" role="alert">{error}</span>}
    </span>
  );
}
