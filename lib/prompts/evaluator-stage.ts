import type { DialogueLine, Metrics, Scenario } from "@/lib/types";
import { formatDialogue, gazeRule } from "./format";

/** Sahne değerlendirici — proje.md 9.3. framework: STAR (mülakat) | SUNUM. */
export function buildStageEvaluatorPrompt(s: Scenario, metrics: Metrics, dialogue: DialogueLine[]): string {
  const star = s.framework === "STAR";
  return `Sen bir sunum ve mülakat koçusun. Aşağıdaki konuşmayı değerlendir.
Sayısal metrikler (hız, dolgu, duraklama, monotonluk, göz teması) sana HAZIR verilmiştir; yeniden
hesaplama, yalnızca yorumunda kullan.${metrics.measured ? "" : " (Yazılı modda zamana dayalı metrikler ölçülmedi; onlara değinme.)"}${gazeRule(metrics)}

KURALLAR:
1. structure: intro / body / conclusion için "yapildi" | "kismen" | "yapilmadi", answeredQuestion (soruya gerçekten cevap verildi mi), comment (1 cümle).
${star ? `2. star: S (Durum), T (Görev), A (Eylem), R (Sonuç) için present + evidence + comment. Dört maddenin hepsini döndür.
` : ""}3. "yapildi"/"kismen" dediğin her madde için evidence alanına KULLANICININ cümlesinden BİREBİR alıntı koy. Uydurma alıntı yasak.
4. Kanıt yoksa "yapilmadi".
5. suggestions: 2–4 öneri. original = kullanıcının cümlesi (birebir), better = daha iyi hali, why = 1 cümle.
6. Dolgu ve hız yorumlarını metriklerden al. Türkçe, kısa, yapıcı. strengths en fazla 3, summary 2–3 cümle.

ÇIKTI: Yalnızca şu şemada JSON:
{"framework":"${s.framework}",${star ? `"star":[{"key":"S","present":"...","evidence":[{"quote":"..."}],"comment":"..."}],` : ""}
 "structure":{"intro":"...","body":"...","conclusion":"...","answeredQuestion":true,"comment":"..."},
 "strengths":["..."],"suggestions":[{"original":"...","better":"...","why":"..."}],"summary":"..."}

SORU: ${s.question ?? s.title}
METRİKLER: ${JSON.stringify(metrics)}
DİYALOG:
${formatDialogue(dialogue, "Mülakatçı")}`;
}
