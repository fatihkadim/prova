"use client";
import { useState } from "react";
import type { Emotion } from "@/lib/types";
import { EMOTION_DOT, EMOTION_LABEL } from "@/lib/labels";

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
        <div className="flex h-48 w-48 items-center justify-center rounded-full glass text-7xl font-semibold text-fg">
          {name[0]}
        </div>
      )}
      <p className="mt-5 text-2xl font-semibold">{name}</p>
      <span data-testid="emotion-badge" className="chip mt-3 text-sm">
        <span className={`h-2 w-2 rounded-full ${EMOTION_DOT[emotion]}`} />
        {EMOTION_LABEL[emotion]} · yoğunluk {intensity.toFixed(1)}
      </span>
      <div className="mt-6 flex h-10 items-end gap-1" aria-hidden>
        {[0.5, 0.8, 1, 0.7, 0.4].map((h, i) => (
          <span
            key={i}
            className={`w-1.5 rounded-full bg-fg ${speaking ? "animate-pulse" : "opacity-20"}`}
            style={{ height: `${h * 100}%`, animationDelay: `${i * 120}ms` }}
          />
        ))}
      </div>
      <p className="mt-1 text-sm text-muted">{speaking ? `${name} konuşuyor…` : " "}</p>
    </div>
  );
}
