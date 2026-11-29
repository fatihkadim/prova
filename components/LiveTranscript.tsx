"use client";
import { useEffect, useRef, useState } from "react";
import type { DialogueLine } from "@/lib/types";
import { EMOTION_LABEL } from "@/lib/labels";

/** Kullanıcı satırının en uzun hâli (sunucudaki sınırla aynı). */
const EDIT_MAX = 4000;

export function LiveTranscript({ lines, partial, characterName, highlightIndex, onEditUser }: {
  lines: DialogueLine[]; partial?: string; characterName: string; highlightIndex?: number | null;
  /** Verilirse kullanıcı satırına basınca klavyeyle düzeltilebilir (ses tanıma yanlış anladıysa). */
  onEditUser?: (line: DialogueLine, text: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<{ line: DialogueLine; draft: string } | null>(null);
  // Yalnızca transkript kutusu kayar (scrollIntoView sayfayı/üst kapsayıcıyı da kaydırıyordu: telefonda karakter ekrandan çıkıyordu).
  // Düzeltme sırasında yeni satır gelse bile kutu kaymaz: yazılan yer gözden kaçmasın.
  useEffect(() => {
    const el = box.current;
    if (el && !editing) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [lines.length, partial, editing]);

  const save = () => {
    if (!editing) return;
    const text = editing.draft.replace(/\s+/g, " ").trim().slice(0, EDIT_MAX);
    if (text && text !== editing.line.text) onEditUser?.(editing.line, text);
    setEditing(null);
  };

  return (
    <div className="card flex max-h-[55vh] min-h-[200px] flex-1 flex-col p-5 md:max-h-none md:min-h-[240px]">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-bold">Canlı transkript</h2>
        {onEditUser && lines.some((l) => l.speaker === "user") && (
          <span className="text-xs text-muted" data-testid="edit-hint">Yanlış anlaşıldıysa cümlenize basıp düzeltin</span>
        )}
      </div>
      <div ref={box} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1" data-testid="transcript">
        {lines.length === 0 && !partial && <p className="text-sm text-muted">Konuşma henüz başlamadı.</p>}
        {lines.map((l, i) =>
          l.speaker === "character" ? (
            <div key={i} className={`max-w-[80%] rounded-xl border border-line bg-surface px-4 py-3 ${highlightIndex === i ? "ring-2 ring-coral" : ""}`} data-testid="line-character">
              <p className="text-xs font-bold uppercase text-muted">
                {characterName}{l.emotion ? ` · ${EMOTION_LABEL[l.emotion].toLocaleLowerCase("tr-TR")}` : ""}
              </p>
              <p className="mt-1">{l.text}</p>
            </div>
          ) : editing?.line === l ? (
            <form
              key={i}
              className="ml-auto flex w-full max-w-[80%] flex-col gap-2"
              onSubmit={(e) => { e.preventDefault(); save(); }}
              data-testid="line-user-edit"
            >
              <textarea
                autoFocus
                rows={Math.min(6, Math.max(2, Math.ceil(editing.draft.length / 48)))}
                maxLength={EDIT_MAX}
                value={editing.draft}
                onChange={(e) => setEditing({ ...editing, draft: e.target.value })}
                onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); }
                  if (e.key === "Escape") { e.preventDefault(); setEditing(null); }
                }}
                aria-label="Cümlenizi düzeltin"
                className="w-full resize-none rounded-xl border-2 border-fg bg-surface px-4 py-3 text-fg outline-none"
                data-testid="line-user-input"
              />
              <div className="flex justify-end gap-2">
                <button type="button" className="btn-outline px-3 py-1 text-sm" onClick={() => setEditing(null)} data-testid="line-user-cancel">Vazgeç</button>
                <button type="submit" className="btn-primary px-3 py-1 text-sm" data-testid="line-user-save">Kaydet</button>
              </div>
            </form>
          ) : onEditUser ? (
            <button
              key={i}
              type="button"
              onClick={() => setEditing({ line: l, draft: l.text })}
              title="Düzeltmek için basın"
              aria-label={`Cümlenizi düzeltin: ${l.text}`}
              className={`ml-auto max-w-[80%] cursor-text rounded-xl bg-fg px-4 py-3 text-left text-bg transition-opacity hover:opacity-90 ${highlightIndex === i ? "ring-2 ring-coral" : ""}`}
              data-testid="line-user"
              data-edited={l.original !== undefined ? "1" : undefined}
            >
              {l.text}
              {l.original !== undefined && <span className="mt-1 block text-xs opacity-70" data-testid="line-user-edited">✎ düzeltildi</span>}
            </button>
          ) : (
            <div key={i} className={`ml-auto max-w-[80%] rounded-xl bg-fg px-4 py-3 text-bg ${highlightIndex === i ? "ring-2 ring-coral" : ""}`} data-testid="line-user">
              {l.text}
            </div>
          ),
        )}
        {partial && <div className="ml-auto max-w-[80%] rounded-xl border border-dashed border-line px-4 py-3 text-muted">{partial} ▍</div>}
      </div>
    </div>
  );
}
