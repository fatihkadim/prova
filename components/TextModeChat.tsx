"use client";
import { useState } from "react";

export function TextModeChat({ disabled, onSend }: { disabled: boolean; onSend: (text: string) => void }) {
  const [text, setText] = useState("");
  const send = () => {
    const t = text.trim();
    if (!t || disabled) return;
    onSend(t);
    setText("");
  };
  return (
    <form
      className="card flex gap-3 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <input
        className="flex-1 rounded-xl border border-line px-4 py-2 outline-none focus:border-petrol"
        placeholder="Cevabınızı yazın…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        data-testid="text-input"
        autoFocus
      />
      <button className="btn-primary" type="submit" disabled={disabled || !text.trim()} data-testid="text-send">
        Gönder
      </button>
    </form>
  );
}
