"use client";
import { useEffect, useRef } from "react";
import type { DialogueLine } from "@/lib/types";
import { EMOTION_LABEL } from "@/lib/labels";

export function LiveTranscript({ lines, partial, characterName, highlightIndex }: {
  lines: DialogueLine[]; partial?: string; characterName: string; highlightIndex?: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Yalnızca transkript kutusu kayar (scrollIntoView sayfayı/üst kapsayıcıyı da kaydırıyordu: telefonda karakter ekrandan çıkıyordu).
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [lines.length, partial]);

  return (
    <div className="card flex max-h-[55vh] min-h-[200px] flex-1 flex-col p-5 md:max-h-none md:min-h-[240px]">
      <h2 className="mb-3 font-bold">Canlı transkript</h2>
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
