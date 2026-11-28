// Arayüz metinleri ve etiketleri (Türkçe).
import type { DirectorPhase, Emotion, Mode, Scenario, StepStatus } from "@/lib/types";

export const EMOTION_LABEL: Record<Emotion, string> = {
  sakin: "Sakin",
  endiseli: "Endişeli",
  uzgun: "Üzgün",
  agliyor: "Ağlıyor",
  ofkeli: "Öfkeli",
  sokta: "Şokta",
  rahatlamis: "Rahatlamış",
};

/** Duygu rozetindeki nokta rengi (tailwind sınıfı); rozetin kendisi cam (chip). */
export const EMOTION_DOT: Record<Emotion, string> = {
  sakin: "bg-teal-400",
  rahatlamis: "bg-emerald-400",
  endiseli: "bg-amber-400",
  uzgun: "bg-sky-400",
  agliyor: "bg-rose-400",
  ofkeli: "bg-red-500",
  sokta: "bg-violet-400",
};

export const STATUS_LABEL: Record<StepStatus, string> = {
  yapildi: "yapıldı",
  kismen: "kısmen",
  yapilmadi: "yapılmadı",
};

export const STATUS_DOT: Record<StepStatus, string> = {
  yapildi: "bg-emerald-700",
  kismen: "bg-amber-500",
  yapilmadi: "bg-red-600",
};

export const DIFFICULTY_LABEL = { sakin: "Sakin", endiseli: "Endişeli", ofkeli: "Öfkeli" } as const;

export function fmtSec(sec: number): string {
  return sec.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
}

export function mmssFromSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Duygu çizgisi değerinin (0 kriz – 100 sakin) sözlü karşılığı. */
export function moodBand(mood: number): "kriz" | "gergin" | "dengeli" | "sakin" {
  if (mood < 25) return "kriz";
  if (mood < 50) return "gergin";
  if (mood < 75) return "dengeli";
  return "sakin";
}

/** t anındaki değer: noktalar arasında doğrusal, uçlarda en yakın nokta. */
export function moodAtTime(points: { t: number; mood: number }[], t: number): number {
  if (points.length === 0) return 50;
  if (t <= points[0]!.t) return points[0]!.mood;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (t <= b.t) return b.t === a.t ? b.mood : a.mood + ((b.mood - a.mood) * (t - a.t)) / (b.t - a.t);
  }
  return points.at(-1)!.mood;
}

export const MODE_LABEL: Record<Mode, string> = { "zor-konusma": "Zor Konuşma", sahne: "Mülakat ve Sunum", satis: "Satış" };

/** Karakterin kim olduğu: Zor Konuşma'da "hastanın kızı", Satış'ta unvanı ve şirketi. */
export function characterRole(s: Scenario): string {
  const c = s.character;
  if (!c) return s.framework === "STAR" ? "Mülakat · STAR" : "Mülakat · kısa sunum";
  return s.mode === "zor-konusma" && (s.context ?? "saglik") === "saglik" ? `hastanın ${c.relation}` : c.relation;
}

/** Konuşmayı kim başlatır: Sahne'de soru varsa mülakatçı, diğerlerinde kullanıcı. */
export function firstSpeaker(s: Scenario): { who: "user" | "character"; title: string; detail: string } {
  const name = s.character?.name ?? s.interviewer?.name ?? "Mülakatçı";
  if (s.mode === "sahne" && s.question) {
    return { who: "character", title: `Önce ${name} konuşacak`, detail: "İlk soruyu o sorar, siz dinleyip cevaplarsınız." };
  }
  const how = s.mode === "satis" ? "kendinizi ve şirketinizi tanıtarak başlayın" : "kendinizi tanıtarak başlayın";
  return { who: "user", title: "Önce siz konuşacaksınız", detail: `${name} sizi bekliyor; ${how}.` };
}

/** Mülakatçının ilk repliği: kendini tanıtır, sonra ilk soruyu sorar ("Merhaba, hoş geldiniz. Ben İrem Aksoy, …"). */
export function interviewerOpening(s: Scenario): string {
  const q = s.question ?? "Kendinizden kısaca bahseder misiniz?";
  const i = s.interviewer;
  if (!i || i.name === "Mülakatçı") return q;
  const title = i.title ? `, ${i.title.toLocaleLowerCase("tr-TR")}` : "";
  // Soru zaten selamlamayla başlıyorsa ikinci kez "Merhaba" denmez.
  const bare = q.replace(/^\s*merhaba[\s,.!]*(?:ho[şs] ?geldiniz[\s,.!]*)?/i, "").replace(/^\s*ho[şs] ?geldiniz[\s,.!]*/i, "");
  return `Merhaba, hoş geldiniz. Ben ${i.name}${title}. ${bare ? bare[0]!.toLocaleUpperCase("tr-TR") + bare.slice(1) : q}`;
}

/** "Mülakatçı" → "mulakatci": görsel dosya adları ASCII. */
export function avatarSlug(name: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  return name.toLocaleLowerCase("tr-TR").replace(/[çğıöşü]/g, (c) => map[c] ?? c).replace(/[^a-z0-9]+/g, "-");
}

/** Yönetmen ajanının sahne evreleri (lib/agents/director.ts). */
export const PHASE_LABEL: Record<DirectorPhase, string> = {
  acilis: "Açılış",
  gelisme: "Gelişme",
  doruk: "Doruk",
  kapanis: "Kapanış",
};

/** Yönetmen yalnızca karakterli modlarda çalışır (Sahne'nin mülakatçısı kendi akışını izler). İstemcide de kullanılır. */
export function hasDirector(s: Pick<Scenario, "character" | "mode">): boolean {
  return Boolean(s.character) && s.mode !== "sahne";
}
