"use client";
import type { Emotion } from "@/lib/types";
import { EMOTION_DOT, EMOTION_LABEL } from "@/lib/labels";
import { CharacterAvatar } from "./CharacterAvatar";

export function CharacterPanel({ name, avatar, emotion, intensity, speaking, hasAvatar }: {
  name: string; avatar?: string; emotion: Emotion; intensity: number; speaking: boolean; hasAvatar: boolean;
}) {
  return (
    <div className="card flex flex-row items-center gap-4 p-4 md:flex-col md:gap-0 md:p-5" data-testid="character-panel">
      {hasAvatar ? (
        <CharacterAvatar name={name} avatar={avatar} emotion={emotion} alt={`${name} — ${EMOTION_LABEL[emotion]}`} className="h-20 w-20 shrink-0 ring-1 ring-glass-border md:h-36 md:w-36" />
      ) : (
        <div className="flex h-36 w-36 items-center justify-center rounded-full glass text-7xl font-semibold text-fg">
          {name[0]}
        </div>
      )}
      {/* Telefonda ad ve duygu avatarın yanında alt alta; geniş ekranda ortalı. */}
      <div className="flex min-w-0 flex-col items-start md:items-center">
        <p className="text-xl font-semibold md:mt-4 md:text-2xl">{name}</p>
        <span data-testid="emotion-badge" className="chip mt-2 text-sm md:mt-3">
          <span className={`h-2 w-2 rounded-full ${EMOTION_DOT[emotion]}`} />
          {EMOTION_LABEL[emotion]} · yoğunluk {intensity.toFixed(1)}
        </span>
      </div>
      <div className="ml-auto flex h-8 items-end gap-1 md:ml-0 md:mt-4" aria-hidden>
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
