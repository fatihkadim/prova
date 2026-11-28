"use client";
import { useState } from "react";
import type { Emotion } from "@/lib/types";
import { EMOTION_LABEL, EMOTION_TONE } from "@/lib/labels";

export function CharacterPanel({ name, emotion, intensity, speaking, hasAvatar }: {
  name: string; emotion: Emotion; intensity: number; speaking: boolean; hasAvatar: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = `/characters/${name.toLocaleLowerCase("tr-TR")}-${emotion}.svg`;
  return (
    <div className="card flex flex-col items-center p-6" data-testid="character-panel">
      {hasAvatar && !imgFailed ? (
        <img key={src} src={src} alt={`${name} — ${EMOTION_LABEL[emotion]}`} className="char-img h-48 w-48" onError={() => setImgFailed(true)} />
      ) : (
        <div className="flex h-48 w-48 items-center justify-center rounded-full bg-petrol-soft text-7xl font-bold text-white ring-8 ring-sky-100">
          {name[0]}
        </div>
      )}
      <p className="mt-4 text-2xl font-bold">{name}</p>
      <span data-testid="emotion-badge" className={`mt-2 rounded-full px-3 py-1 text-sm font-semibold ${EMOTION_TONE[emotion]}`}>
        {EMOTION_LABEL[emotion]} · yoğunluk {intensity.toFixed(1)}
      </span>
      <div className="mt-6 flex h-10 items-end gap-1" aria-hidden>
        {[0.5, 0.8, 1, 0.7, 0.4].map((h, i) => (
          <span
            key={i}
            className={`w-2 rounded bg-petrol ${speaking ? "animate-pulse" : "opacity-20"}`}
            style={{ height: `${h * 100}%`, animationDelay: `${i * 120}ms` }}
          />
        ))}
      </div>
      <p className="mt-1 text-sm text-muted">{speaking ? `${name} konuşuyor…` : " "}</p>
    </div>
  );
}
