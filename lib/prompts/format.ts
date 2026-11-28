import type { DialogueLine } from "@/lib/types";

export function mmss(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** "[mm:ss] Kullanıcı/Karakter: metin" */
export function formatDialogue(dialogue: DialogueLine[], characterLabel = "Karakter"): string {
  return dialogue
    .map((l) => `[${mmss(l.t)}] ${l.speaker === "user" ? "Kullanıcı" : characterLabel}: ${l.text}`)
    .join("\n");
}
