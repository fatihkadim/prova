"use client";
// "Göndermeden önce onayla": ses tanımanın yazdığı cümle karaktere gitmeden burada bekler.
// Kullanıcı düzeltebilir; "Gönder" (Enter) karaktere yollar, "Sil" atar. Konuşmaya devam edilirse metin eklenir.
import { useEffect, useRef } from "react";

const DRAFT_MAX = 4000;

export function VoiceDraft({ text, onChange, onSend, onDiscard }: {
  text: string;
  onChange: (text: string) => void;
  onSend: () => void;
  onDiscard: () => void;
}) {
  const sendRef = useRef<HTMLButtonElement>(null);
  // Kutu açılınca klavye kısayolları hemen çalışsın diye "Gönder" odaklanır (metin kutusuna basınca düzenleme başlar).
  useEffect(() => {
    sendRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="card border-2 border-fg p-4" role="region" aria-label="Gönderilmeyi bekleyen cümleniz" data-testid="voice-draft">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">Gönderilmeyi bekliyor</p>
        <p className="text-xs text-muted">Yanlış anlaşıldıysa düzeltin</p>
      </div>
      <textarea
        rows={Math.min(5, Math.max(2, Math.ceil(text.length / 60)))}
        maxLength={DRAFT_MAX}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSend(); }
          if (e.key === "Escape") { e.preventDefault(); onDiscard(); }
        }}
        aria-label="Cümleniz"
        className="mt-2 w-full resize-none rounded-xl border border-line bg-surface px-3 py-2 text-fg outline-none focus:border-fg"
        data-testid="voice-draft-input"
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-muted">Konuşmaya devam ederseniz söyledikleriniz buraya eklenir.</p>
        <div className="flex shrink-0 gap-2">
          <button type="button" className="btn-outline px-3 py-1.5 text-sm" onClick={onDiscard} data-testid="voice-draft-discard">Sil</button>
          <button ref={sendRef} type="button" className="btn-primary px-4 py-1.5 text-sm" onClick={onSend} disabled={!text.trim()} data-testid="voice-draft-send">Gönder</button>
        </div>
      </div>
    </div>
  );
}
