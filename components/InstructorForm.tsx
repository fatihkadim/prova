"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SalesStep, Session, SpikesStep, StepStatus } from "@/lib/types";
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

  return (
    <div className="mt-6 flex flex-col gap-4">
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
      <textarea className="card min-h-28 p-4" placeholder="Eğitmen notu" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn-primary self-end" onClick={() => void approve()} disabled={saving} data-testid="approve">Onayla</button>
    </div>
  );
}
