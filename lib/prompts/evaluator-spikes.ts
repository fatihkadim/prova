import type { DialogueLine, Metrics, Scenario } from "@/lib/types";
import { formatDialogue, gazeRule } from "./format";
import { contextOf } from "@/lib/scenarios/contexts";

/** SPIKES değerlendirici — proje.md 9.2. */
export function buildSpikesEvaluatorPrompt(s: Scenario, metrics: Metrics, dialogue: DialogueLine[]): string {
  const ctx = contextOf(s);
  const who = ctx === "saglik" ? "bir hemşirelik iletişim eğitmenisin"
    : ctx === "is" ? "iş hayatında zor konuşmalar üzerine çalışan bir iletişim koçusun"
    : "günlük hayatta zor konuşmalar üzerine çalışan bir iletişim koçusun";
  return `Sen ${who}. Aşağıdaki diyaloğu SPIKES protokolüne göre değerlendir.${ctx === "saglik" ? "" : `
(Bu bir hastane konuşması değil. SPIKES'ı genel bir zor konuşma çerçevesi olarak kullan: uygun ortam ve giriş, karşı tarafın
ne bildiğini/nasıl gördüğünü öğrenme, konuya girmek için izin/hazırlık, zor bilgiyi açık ve sade verme, duyguya yanıt,
özet ve birlikte sonraki adım.)`}
Sayısal metrikler (hız, duraklama, araya girme, dolgu) sana HAZIR verilmiştir; bunları yeniden
hesaplama, yalnızca yorumunda kullan.${metrics.measured ? "" : " (Yazılı modda zamana dayalı metrikler ölçülmedi; onlara değinme.)"}${gazeRule(metrics)}

KURALLAR:
1. Her SPIKES adımı için status: "yapildi" | "kismen" | "yapilmadi".
   Adım anahtarları ve etiketleri: S1 "Ortamı hazırlama", P "Algıyı öğrenme", I "Davet / izin",
   K "Bilgi verme", E "Duygulara yanıt", S2 "Özet ve plan". Altı adımın hepsini sırayla döndür.
2. "yapildi" ya da "kismen" dediğin her adım için evidence alanına KULLANICININ söylediği
   cümleden BİREBİR alıntı koy (kelimesi kelimesine). Uydurma alıntı yasak. Karakterin cümlesini alıntılama.
3. Kanıt bulamıyorsan status "yapilmadi" olmalı.
4. E (Emotions) adımında metriklerdeki silenceTolerance değerini dikkate al:
   karakter ağladıktan sonra 2 saniyeden kısa bekleme empatiyi zayıflatır.
5. suggestions: 2–4 öneri. original = kullanıcının sorunlu cümlesi (birebir),
   better = "şöyle söyleyebilirdin" önerisi, why = 1 cümle.
6. jargonReview: ${ctx === "saglik" ? "metriklerdeki jargon terimleri için sade Türkçe karşılık." : "boş liste döndür."}
7. Türkçe, kısa, yargılamayan ve yapıcı bir dil kullan. strengths en fazla 3, summary 2–3 cümle.

ÇIKTI: Yalnızca şu şemada JSON:
{"framework":"SPIKES","spikes":[{"key":"S1","label":"...","status":"...","evidence":[{"quote":"..."}],"comment":"..."}],
 "jargonReview":[{"term":"...","plainAlternative":"..."}],"strengths":["..."],
 "suggestions":[{"original":"...","better":"...","why":"..."}],"summary":"..."}

SENARYO: ${s.title} — ${s.brief}
METRİKLER: ${JSON.stringify(metrics)}
DİYALOG:
${formatDialogue(dialogue, s.character?.name ?? "Karakter")}`;
}
