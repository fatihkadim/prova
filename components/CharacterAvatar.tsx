"use client";
import { useState } from "react";
import type { Emotion } from "@/lib/types";
import { avatarSlug } from "@/lib/labels";

/**
 * Karakter görseli: önce sentetik fotoğraf (.webp), yoksa çizim (.svg), o da yoksa baş harf.
 * Fotoğraflar public/characters/<ad>-<duygu>.webp; hepsi yapay zekâyla üretilmiş, gerçek kişi değil.
 */
export function CharacterAvatar({ name, avatar, emotion, alt, className = "" }: { name: string; avatar?: string; emotion: Emotion; alt: string; className?: string }) {
  const base = `/characters/${avatar ?? avatarSlug(name)}-${emotion}`;
  // key: duygu değişince deneme sırası baştan başlar
  return <AvatarImage key={base} base={base} name={name} alt={alt} className={className} />;
}

function AvatarImage({ base, name, alt, className }: { base: string; name: string; alt: string; className: string }) {
  const sources = [`${base}.webp`, `${base}.svg`];
  const [i, setI] = useState(0);
  if (i >= sources.length) {
    return (
      <div className={`flex items-center justify-center rounded-full glass text-5xl font-semibold text-fg ${className}`} data-testid="avatar-initial">
        {name[0]}
      </div>
    );
  }
  return (
    <img
      src={sources[i]}
      alt={alt}
      className={`char-img rounded-full object-cover ${className}`}
      onError={() => setI((n) => n + 1)}
      data-testid="avatar-img"
    />
  );
}
