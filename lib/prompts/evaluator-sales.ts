import type { DialogueLine, Metrics, Scenario } from "@/lib/types";
import { SALES_LABELS } from "@/lib/types";
import { formatDialogue, gazeRule } from "./format";
import { contextOf } from "@/lib/scenarios/contexts";

/** Satış görüşmesi değerlendirici: beş adım (açılış, ihtiyaç, değer, itiraz, kapanış). */
export function buildSalesEvaluatorPrompt(s: Scenario, metrics: Metrics, dialogue: DialogueLine[]): string {
  const steps = Object.entries(SALES_LABELS).map(([k, v]) => `${k} "${v}"`).join(", ");
  const negotiation = contextOf(s) === "pazarlik";
  return `Sen deneyimli bir ${negotiation ? "müzakere ve ikna koçusun. Aşağıdaki ikna/pazarlık görüşmesini" : "B2B satış koçusun. Aşağıdaki satış görüşmesini"} beş adımlı çerçeveye göre değerlendir.${negotiation ? `
(Bu bir satış değil, ikna/pazarlık görüşmesi: "müşteri" yerine karşı tarafı (yönetici, ev sahibi, tedarikçi), "ürün" yerine
kullanıcının talebini ya da teklifini düşün. DEGER: talebin karşı tarafa ne kazandıracağını gerekçelendirme; ITIRAZ: karşı
tarafın kısıtını anlayıp alternatif sunma; KAPANIS: somut bir anlaşma ya da sonraki adım.)` : ""}
Sayısal metrikler (hız, duraklama, araya girme, dolgu) sana HAZIR verilmiştir; bunları yeniden
hesaplama, yalnızca yorumunda kullan.${metrics.measured ? "" : " (Yazılı modda zamana dayalı metrikler ölçülmedi; onlara değinme.)"}${gazeRule(metrics)}

ADIMLAR (anahtar "etiket"): ${steps}
- ACILIS: kendini ve şirketini tanıtma, müşterinin zamanına saygı, görüşmenin amacını ve gündemini netleştirme.
- IHTIYAC: açık uçlu sorularla müşterinin sorununu, etkisini ve karar sürecini keşfetme; ürünü anlatmadan önce dinleme.
- DEGER: ürünün özelliklerini değil, müşterinin söylediği ihtiyaca bağlanan somut faydayı anlatma (zaman, maliyet, risk).
- ITIRAZ: itirazı kabul edip anlamaya çalışma (soru sorma), savunmaya geçmeden kanıtla karşılık verme; fiyatı hemen kırmama.
- KAPANIS: net ve küçük bir sonraki adım önerme (tarihli demo, pilot, teklif), müşteriden onay alma, özetleme.

KURALLAR:
1. Beş adımın hepsini sırayla döndür; status: "yapildi" | "kismen" | "yapilmadi".
2. "yapildi" ya da "kismen" dediğin her adım için evidence alanına KULLANICININ (satış temsilcisinin) söylediği
   cümleden BİREBİR alıntı koy (kelimesi kelimesine). Uydurma alıntı yasak. Müşterinin cümlesini alıntılama.
3. Kanıt bulamıyorsan status "yapilmadi" olmalı.
4. Metriklerdeki interruptions değerini dikkate al: müşterinin sözünü kesmek ITIRAZ ve IHTIYAC adımlarını zayıflatır.
5. Ürünü müşteri ihtiyacını sormadan uzun uzun anlatmak, baskıcı kapanış ya da ilk itirazda indirim teklif etmek zayıflıktır.
6. suggestions: 2–4 öneri. original = kullanıcının sorunlu cümlesi (birebir),
   better = "şöyle söyleyebilirdin" önerisi, why = 1 cümle.
7. Türkçe, kısa, yargılamayan ve yapıcı bir dil kullan. strengths en fazla 3, summary 2–3 cümle.

ÇIKTI: Yalnızca şu şemada JSON:
{"framework":"SATIS","sales":[{"key":"ACILIS","label":"...","status":"...","evidence":[{"quote":"..."}],"comment":"..."}],
 "strengths":["..."],"suggestions":[{"original":"...","better":"...","why":"..."}],"summary":"..."}

SENARYO: ${s.title} — ${s.brief}
ÜRÜN VE MÜŞTERİ BİLGİSİ: ${s.medicalFacts ?? "-"}
METRİKLER: ${JSON.stringify(metrics)}
DİYALOG:
${formatDialogue(dialogue, s.character?.name ?? "Müşteri")}`;
}
