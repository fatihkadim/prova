import type { Evaluation, StepStatus } from "@/lib/types";
import { isUnsupported } from "@/lib/evidence";

const POINTS: Record<StepStatus, number> = { yapildi: 1, kismen: 0.5, yapilmadi: 0 };

/**
 * Karnenin yapı adımlarından (SPIKES / satış / STAR / sunum yapısı) 1–5 arası sistem puanı.
 * Kanıtsız adımlar yapılmamış sayılır. Puanlanacak adım yoksa null döner.
 */
export function systemScore(ev: Evaluation): number | null {
  const pts: number[] = [];
  ev.spikes?.forEach((s) => pts.push(isUnsupported(s) ? 0 : POINTS[s.status]));
  ev.sales?.forEach((s) => pts.push(isUnsupported(s) ? 0 : POINTS[s.status]));
  ev.star?.forEach((s) => pts.push(isUnsupported(s) ? 0 : POINTS[s.present]));
  if (ev.structure) {
    const st = ev.structure;
    pts.push(POINTS[st.intro], POINTS[st.body], POINTS[st.conclusion], st.answeredQuestion ? 1 : 0);
  }
  if (pts.length === 0) return null;
  const frac = pts.reduce((a, b) => a + b, 0) / pts.length;
  return 1 + Math.round(frac * 4);
}

/** Kullanıcının kendi puanı ile sistem puanını karşılaştıran kısa yorum. */
export function compareRatings(self: number, system: number): { title: string; body: string } {
  const d = self - system;
  if (d === 0) return { title: "Kendini doğru değerlendirdin", body: "Hissettiğin ile karnedeki sonuç örtüşüyor. Bu, kendi performansını iyi okuyabildiğini gösterir." };
  if (d === 1) return { title: "Biraz iyimsersin", body: "Kendini karnenin gösterdiğinden bir tık daha hazır hissetmişsin. Eksik kalan adımlara göz at." };
  if (d >= 2) return { title: "Kendine fazla güveniyor olabilirsin", body: "Hissin ile sonuç arasında belirgin bir fark var. Karnedeki önerileri dikkatle oku; gerçek görüşmede atlanan adımlar fark yaratır." };
  if (d === -1) return { title: "Kendine biraz haksızlık ediyorsun", body: "Karne, hissettiğinden biraz daha iyi iş çıkardığını gösteriyor." };
  return { title: "Düşündüğünden çok daha iyiydin", body: "Kendini hazır hissetmesen de adımların çoğunu yapmışsın. Güçlü yönlerine bak ve kendine güven." };
}
