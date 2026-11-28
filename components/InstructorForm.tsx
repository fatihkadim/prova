"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SalesStep, Session, SpikesStep, StepStatus } from "@/lib/types";
import type { AssistResult, StepSuggestion } from "@/lib/agents/assistant";
import { STATUS_LABEL } from "@/lib/labels";
import { startNavProgress } from "@/lib/nav-progress";

export function InstructorForm({ session }: { session: Session }) {
  const router = useRouter();
  // Satış karnesinde satış adımları, diğerlerinde SPIKES adımları düzenlenir.
  const field: "sales" | "spikes" = session.evaluation.sales ? "sales" : "spikes";
  const [steps, setSteps] = useState<(SpikesStep | SalesStep)[]>(
    (field === "sales" ? (session.instructor?.edits.sales ?? session.evaluation.sales) : (session.instructor?.edits.spikes ?? session.evaluation.spikes)) ?? [],
  );
  const [note, setNote] = useState(session.instructor?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [assist, setAssist] = useState<AssistResult | null>(null);
  const [assisting, setAssisting] = useState(false);
  const [assistError, setAssistError] = useState<string | null>(null);
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const [prevNote, setPrevNote] = useState<string | null>(null);

  async function approve() {
    setSaving(true);
    const res = await fetch("/api/sessions", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: session.id, instructor: { approved: true, edits: steps.length ? { [field]: steps } : {}, note } }),
    });
    setSaving(false);
    if (res.ok) {
      startNavProgress();
      router.push(`/report/${session.id}`);
    }
  }

  /** Asistan yalnızca öneri getirir: not kutusu ve adımlar eğitmen düğmeye basınca değişir. */
  async function askAssistant() {
    setAssisting(true);
    setAssistError(null);
    try {
      const res = await fetch("/api/instructor-assist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: session.id }) });
      const data = (await res.json().catch(() => ({}))) as AssistResult & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Asistan şu an çalışamadı.");
      setAssist(data);
      setApplied(new Set());
    } catch (e) {
      setAssistError((e as Error).message);
    } finally {
      setAssisting(false);
    }
  }

  function takeDraft() {
    if (!assist) return;
    setPrevNote(note);
    setNote(assist.noteDraft);
  }

  function applySuggestion(sg: StepSuggestion) {
    if (sg.section !== field) return;
    setSteps((all) => all.map((x) => (x.key === sg.key ? { ...x, status: sg.to } : x)));
    setApplied((a) => new Set(a).add(`${sg.section}/${sg.key}`));
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      <section className="card p-5" data-testid="assistant-panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Eğitmen asistanı</h2>
            <p className="text-sm text-muted">Not taslağı, dikkat edilecek noktalar ve adım önerileri hazırlar. Hiçbir şeyi siz onaylamadan değiştirmez.</p>
          </div>
          <button type="button" className="btn-outline" onClick={() => void askAssistant()} disabled={assisting} data-testid="assistant-run" data-no-progress>
            {assisting ? (
              <>
                <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fg opacity-50" /><span className="relative inline-flex h-2 w-2 rounded-full bg-fg" /></span>
                Hazırlanıyor…
              </>
            ) : assist ? "Yeniden hazırla" : "Taslak hazırla"}
          </button>
        </div>
        {assisting && !assist && (
          <div className="mt-4 flex flex-col gap-2" aria-hidden>
            <div className="shimmer h-4 w-11/12" /><div className="shimmer h-4 w-9/12" /><div className="shimmer h-4 w-10/12" />
          </div>
        )}
        {assistError && <p className="mt-3 text-sm text-red-500" role="alert">{assistError}</p>}
        {assist && (
          <div className="mt-4 flex flex-col gap-4" data-testid="assistant-result" data-source={assist.source}>
            <div className="reveal glass rounded-2xl p-4" style={{ "--i": 0 } as React.CSSProperties}>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Not taslağı{assist.source === "kural" ? " (otomatik)" : ""}</p>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed" data-testid="assistant-draft">{assist.noteDraft}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn-primary" onClick={takeDraft} data-testid="assistant-use-draft" data-no-progress>Taslağı not kutusuna al</button>
                {prevNote !== null && <button type="button" className="btn-outline" onClick={() => { setNote(prevNote); setPrevNote(null); }} data-no-progress>Geri al</button>}
              </div>
            </div>
            {assist.flags.length > 0 && (
              <ul className="flex flex-col gap-2" data-testid="assistant-flags">
                {assist.flags.map((f, i) => (
                  <li key={i} className="reveal flex items-start gap-2 text-sm" style={{ "--i": i + 1 } as React.CSSProperties}>
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${f.severity === "dikkat" ? "bg-amber-400 text-black" : "glass text-muted"}`} aria-hidden>{f.severity === "dikkat" ? "!" : "i"}</span>
                    <span><span className="font-semibold">{f.label}</span> <span className="text-muted">· {f.detail}</span></span>
                  </li>
                ))}
              </ul>
            )}
            {assist.suggestions.length > 0 && (
              <ul className="flex flex-col gap-2" data-testid="assistant-suggestions">
                {assist.suggestions.map((sg) => {
                  const id = `${sg.section}/${sg.key}`;
                  const done = applied.has(id);
                  return (
                    <li key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3 text-sm">
                      <span className="min-w-0">
                        <span className="font-semibold">{sg.label}</span>
                        <span className="text-muted"> · {STATUS_LABEL[sg.from]} → </span>
                        <span className="font-semibold">{STATUS_LABEL[sg.to]}</span>
                        <span className="block text-muted">{sg.reason}</span>
                      </span>
                      <button type="button" className="btn-outline" disabled={done || sg.section !== field} onClick={() => applySuggestion(sg)} data-testid={`assistant-apply-${sg.key}`} data-no-progress>
                        {done ? "Uygulandı" : "Uygula"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>

      {steps.map((s, i) => (
        <div key={s.key} className="card flex items-center justify-between gap-4 p-4">
          <div>
            <p className="font-bold">{s.label}</p>
            <p className="text-sm text-muted">{s.evidence[0]?.quote ? `“${s.evidence[0].quote}”` : "kanıt yok"}</p>
          </div>
          <select
            className="rounded-lg border border-line px-3 py-2"
            value={s.status}
            data-testid={`edit-${s.key}`}
            onChange={(e) => setSteps((all) => all.map((x, j) => (j === i ? { ...x, status: e.target.value as StepStatus } : x)))}
          >
            {(Object.keys(STATUS_LABEL) as StepStatus[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
          </select>
        </div>
      ))}
      <textarea className="card min-h-28 p-4" placeholder="Eğitmen notu" value={note} onChange={(e) => setNote(e.target.value)} data-testid="instructor-note" />
      <button className="btn-primary self-end" onClick={() => void approve()} disabled={saving} data-testid="approve">Onayla</button>
    </div>
  );
}
