// Türk nezaket kalıpları: "kolay gelsin", "geçmiş olsun", "rica etsem", "kusura bakmayın", "hayırlı olsun"…
// Kullanıcı yerinde kullandı mı? Kalıplar kategorilere ayrılır; bağlama göre beklenen ama söylenmeyenler öneri olur
// (sağlıkta "geçmiş olsun", bayramda bayram tebriği, her konuşmada selam ve kapanış). Kural tabanlı; dil modeli yok.
import type { DialogueLine, Metrics } from "@/lib/types";
import { normalizeTr, splitSentences } from "./normalize";

export type CourtesyKind = "selam" | "rica" | "tesekkur" | "ozur" | "dilek" | "kapanis";

const PHRASES: Record<CourtesyKind, string[]> = {
  selam: ["merhaba", "merhabalar", "günaydın", "iyi günler", "iyi akşamlar", "hoş geldiniz", "hoş bulduk", "kolay gelsin", "selamünaleyküm", "selamün aleyküm", "selam"],
  rica: ["rica etsem", "rica ediyorum", "rica ederim", "lütfen", "zahmet olmazsa", "zahmet olmayacaksa", "mümkünse", "müsaadenizle", "izninizle", "müsaade ederseniz", "izin verirseniz"],
  tesekkur: ["teşekkür ederim", "teşekkürler", "teşekkür ediyorum", "çok teşekkürler", "sağ olun", "sağolun", "eksik olmayın", "çok naziksiniz", "minnettarım", "eyvallah"],
  ozur: ["kusura bakmayın", "özür dilerim", "affedersiniz", "kusura bakmayınız", "bağışlayın"],
  dilek: [
    "geçmiş olsun", "allah şifa versin", "acil şifalar", "şifalar dilerim", "başınız sağ olsun", "sabırlar dilerim", "allah sabır versin",
    "hayırlı olsun", "güle güle kullanın", "hayırlı işler", "bayramınız kutlu olsun", "iyi bayramlar", "bayramınız mübarek olsun", "nice bayramlara",
  ],
  kapanis: ["iyi günler", "iyi çalışmalar", "görüşmek üzere", "hoşça kalın", "kendinize iyi bakın", "kolay gelsin", "iyi akşamlar", "allaha ısmarladık", "esen kalın"],
};

export const COURTESY_LABEL: Record<CourtesyKind, string> = {
  selam: "Selam / açılış",
  rica: "Rica",
  tesekkur: "Teşekkür",
  ozur: "Özür",
  dilek: "İyi dilek",
  kapanis: "Kapanış",
};

const padded = (t: string) => ` ${normalizeTr(t)} `;
const COMPILED = (Object.entries(PHRASES) as [CourtesyKind, string[]][]).map(([kind, list]) => ({
  kind,
  list: list.map((p) => ({ phrase: p, key: padded(p) })).sort((a, b) => b.key.length - a.key.length),
}));

/** Bir cümledeki nezaket kalıpları (aynı kalıp birden fazla kategoride olabilir: "kolay gelsin" hem selam hem kapanış). */
export function findCourtesy(sentence: string): { kind: CourtesyKind; phrase: string }[] {
  const s = padded(sentence);
  const out: { kind: CourtesyKind; phrase: string }[] = [];
  for (const { kind, list } of COMPILED) {
    const hit = list.find((p) => s.includes(p.key));
    if (hit) out.push({ kind, phrase: hit.phrase });
  }
  return out;
}

export interface CourtesyContext {
  /** Senaryo bağlamı (lib/scenarios/contexts.ts): sağlıkta "geçmiş olsun" beklenir. */
  context?: string;
  /** Özel gün: bayramda tebrik beklenir. */
  occasion?: "bayram";
}

/** Senaryodan özel günü çıkarır (başlık ya da özette "bayram" geçiyorsa). */
export function occasionOf(s: { title?: string; brief?: string }): CourtesyContext["occasion"] {
  return /bayram/i.test(`${s.title ?? ""} ${s.brief ?? ""}`) ? "bayram" : undefined;
}

export function computeCourtesy(dialogue: DialogueLine[], ctx: CourtesyContext = {}): NonNullable<Metrics["courtesy"]> {
  const user = dialogue.filter((l) => l.speaker === "user");
  const found: NonNullable<Metrics["courtesy"]>["found"] = [];
  for (const [idx, line] of user.entries()) {
    for (const sentence of splitSentences(line.text)) {
      for (const f of findCourtesy(sentence)) {
        // Selam yalnızca ilk iki konuşmada, kapanış yalnızca son iki konuşmada sayılır (ortada "iyi günler" kapanış değildir).
        if (f.kind === "selam" && idx > 1) continue;
        if (f.kind === "kapanis" && idx < user.length - 2) continue;
        found.push({ kind: f.kind, phrase: f.phrase, at: line.t / 1000, sentence });
      }
    }
  }
  const has = (k: CourtesyKind, re?: RegExp) => found.some((f) => f.kind === k && (!re || re.test(f.phrase)));
  const tips: string[] = [];
  if (user.length === 0) return { found, tips };
  if (!has("selam")) tips.push("Açılışta selam vermediniz. Bir “Merhaba” ya da “Kolay gelsin” ilk cümleyi yumuşatır.");
  if (ctx.context === "saglik" && !has("dilek", /geçmiş olsun|şifa/)) tips.push("Hasta yakınına “Geçmiş olsun” demediniz; bu kısa dilek Türkçede güveni hemen kurar.");
  if (ctx.occasion === "bayram" && !has("dilek", /bayram/)) tips.push("Bayram gününde “İyi bayramlar” ya da “Bayramınız kutlu olsun” demek konuşmayı sıcak açar.");
  if (user.length >= 3 && !has("tesekkur")) tips.push("Hiç teşekkür etmediniz. “Vakit ayırdığınız için teşekkür ederim” gibi bir cümle saygıyı gösterir.");
  if ((ctx.context === "pazarlik" || ctx.context === "satis") && !has("rica")) tips.push("Talep ederken “Rica etsem…” ya da “Mümkünse…” gibi yumuşatıcılar ikna etmeyi kolaylaştırır.");
  if (user.length >= 3 && !has("kapanis")) tips.push("Konuşmayı bir kapanışla bitirmediniz: “İyi çalışmalar” ya da “Kendinize iyi bakın”.");
  return { found, tips };
}
