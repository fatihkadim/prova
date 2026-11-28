"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

/** İki ayrı açık rıza onayı (KVKK: rıza belirli bir konuya ilişkin olmalı; yurt dışı aktarım ayrıca onaylanır). */
export function ConsentForm({ next, version }: { next: string; version: string }) {
  const router = useRouter();
  const [processing, setProcessing] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!processing || !transfer) {
      setError("Prova yapabilmek için iki onayın da verilmesi gerekiyor.");
      return;
    }
    setBusy(true);
    setError("");
    const res = await fetch("/api/consent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ processing, transfer, version }),
    }).catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      setError(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "Onay kaydedilemedi, tekrar deneyin.");
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mt-6 flex flex-col gap-4" data-testid="consent-form">
      <label className="card flex cursor-pointer items-start gap-3 p-5">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={processing} onChange={(e) => setProcessing(e.target.checked)} data-testid="consent-processing" />
        <span>
          <span className="block font-semibold">Konuşma metnimin ve karnemin işlenmesine ve saklanmasına açık rıza veriyorum.</span>
          <span className="block text-sm text-muted">Karne şifreli olarak yerel veritabanında tutulur ve süresi dolunca silinir.</span>
        </span>
      </label>
      <label className="card flex cursor-pointer items-start gap-3 p-5">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={transfer} onChange={(e) => setTransfer(e.target.checked)} data-testid="consent-transfer" />
        <span>
          <span className="block font-semibold">Prova sırasında sesimin ve konuşma metnimin yurt dışındaki yapay zekâ hizmetine aktarılmasına açık rıza veriyorum.</span>
          <span className="block text-sm text-muted">Bu sağlayıcı sesi yazıya çevirmek ve karakterin cevabını üretmek için kullanılır.</span>
        </span>
      </label>
      {error && <p className="text-sm text-amber-700" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={busy} data-testid="consent-submit">
          {busy ? "Kaydediliyor…" : "Onaylıyorum, devam et"}
        </button>
        <Link href="/" className="btn-outline">Vazgeç</Link>
      </div>
      <p className="text-xs text-muted">Onayınızı istediğiniz zaman &quot;Karnelerim&quot; sayfasından geri çekebilirsiniz.</p>
    </form>
  );
}
