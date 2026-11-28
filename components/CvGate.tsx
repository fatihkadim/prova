"use client";
// CV'ye dayalı mülakat: önce CV yüklenir, mülakatçı soru planını hazırlar; ancak ondan sonra "Başla" görünür.
import { useRef, useState, type ReactNode } from "react";
import { saveCvPlan, useCvPlan } from "@/lib/cv/store";
import type { CvPlan } from "@/lib/cv/plan";

const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

export function CvGate({ baseId, scenarioId, interviewerName, children }: {
  baseId: string; scenarioId: string; interviewerName: string; children: ReactNode;
}) {
  const plan = useCvPlan(baseId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError("Dosya çok büyük (en fazla 5 MB).");
      return;
    }
    setBusy(true);
    setFileName(file.name);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("scenarioId", scenarioId);
      const res = await fetch("/api/cv", { method: "POST", body: form });
      const body = (await res.json().catch(() => null)) as (CvPlan & { error?: string }) | null;
      if (!res.ok || !body || body.error) {
        setError(body?.error ?? "CV yüklenemedi. Tekrar deneyin.");
        return;
      }
      saveCvPlan(baseId, body);
    } catch {
      setError("Bağlantı sorunu: CV gönderilemedi. Tekrar deneyin.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-5" data-testid="cv-gate">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">CV'niz</p>
        {plan ? (
          <div data-testid="cv-ready">
            <p className="mt-2 text-sm font-semibold">✓ {interviewerName} CV'nizi okudu</p>
            <p className="mt-1 text-sm text-muted" data-testid="cv-headline">{plan.headline}</p>
            <p className="mt-2 text-xs text-muted">
              Size özel {plan.questions.length} soru hazırlandı; sorular mülakatta sürpriz olsun diye burada gösterilmiyor.
            </p>
            <button type="button" className="btn-outline mt-3 px-4 py-1.5 text-sm" onClick={() => input.current?.click()} disabled={busy} data-testid="cv-replace">
              {busy ? "Okunuyor…" : "Başka bir CV yükle"}
            </button>
          </div>
        ) : (
          <div>
            <p className="mt-2 text-sm text-muted">
              PDF, Word (.docx) ya da metin dosyası, en fazla 5 MB. Telefon, e-posta ve TC kimlik numarası gönderilmeden
              önce gizlenir; dosyanız ve metni saklanmaz, yalnızca bu sekmede soru planı tutulur.
            </p>
            <button
              type="button"
              className="btn-primary mt-3 w-full px-5 py-2.5"
              onClick={() => input.current?.click()}
              disabled={busy}
              data-testid="cv-upload"
            >
              {busy ? `${fileName ?? "CV"} okunuyor…` : "CV yükle"}
            </button>
            {busy && <p className="mt-2 text-xs text-muted">{interviewerName} CV'nizi inceliyor ve sorularını hazırlıyor (10–20 sn).</p>}
          </div>
        )}
        {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900" role="alert" data-testid="cv-error">{error}</p>}
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          className="hidden"
          data-testid="cv-file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
          }}
        />
      </div>
      {plan ? children : (
        <p className="glass rounded-2xl p-4 text-center text-sm text-muted" data-testid="cv-needed">Mülakatı başlatmak için önce CV'nizi yükleyin.</p>
      )}
    </div>
  );
}
