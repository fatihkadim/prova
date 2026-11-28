// Tanıtım turlarının adımları. `target` bir CSS seçicisidir; sayfada yoksa ya da görünmüyorsa adım atlanır.
// Hedefsiz adım ekranın ortasında açılır (karşılama / kapanış).
import type { TourId } from "./keys";

export type TourSide = "top" | "bottom" | "left" | "right";

export interface TourStep {
  target?: string;
  title: string;
  body: string;
  side?: TourSide;
}

export interface TourDef {
  id: TourId;
  /** Hangi adreste geçerli. */
  match: (path: string) => boolean;
  label: string;
  steps: TourStep[];
}

const tid = (id: string) => `[data-testid="${id}"]`;
const tour = (id: string) => `[data-tour="${id}"]`;

export const TOURS: TourDef[] = [
  {
    id: "ana",
    match: (p) => p === "/",
    label: "Ana sayfa turu",
    steps: [
      { title: "Prova'ya hoş geldiniz 👋", body: "Zor konuşmaları gerçek bir insanın karşısına çıkmadan önce sanal bir karakterle sesli olarak deneyebilirsiniz. Bir dakikada her şeyi gösterelim." },
      { target: tour("modlar"), title: "Üç prova türü", body: "Zor konuşma (ör. kötü haber verme), sahne (sunum ve mülakat) ya da satış. Seçtiğiniz türe göre senaryolar değişir.", side: "bottom" },
      { target: tour("senaryolar"), title: "Bir senaryo seçin", body: "Her kartta karşınızdaki kişiyi ve durumu görürsünüz. Karta tıklayınca vaka özeti açılır, oradan provayı başlatırsınız.", side: "top" },
      { target: tid("nav-trainer"), title: "Kişisel antrenör", body: "Birkaç prova yaptıktan sonra antrenör, karnelerinize bakıp hangi adımı çalışmanız gerektiğini ve sıradaki provayı önerir.", side: "bottom" },
      { target: tid("nav-reports"), title: "Karneleriniz", body: "Her provanın sonunda kanıta dayalı bir karne hazırlanır. Karnelerinizi buradan görür, indirir ya da silersiniz.", side: "bottom" },
      { target: tid("theme-toggle"), title: "Açık ya da koyu", body: "Göz yormayan temayı seçin; tercihiniz yalnızca bu tarayıcıda saklanır.", side: "bottom" },
      { title: "Hazırsınız", body: "Turu istediğiniz zaman üstteki “?” düğmesinden yeniden açabilirsiniz. Merak ettikleriniz için Sıkça Sorulan Sorular sayfasına göz atın." },
    ],
  },
  {
    id: "vaka",
    match: (p) => p.startsWith("/case/"),
    label: "Vaka sayfası turu",
    steps: [
      { target: tour("vaka-ozet"), title: "Vaka özeti ve rolünüz", body: "Durumu ve sizin kim olduğunuzu buradan okuyun. Konuşmayı kimin başlatacağı da burada yazar.", side: "right" },
      { target: tid("counterpart-picker"), title: "Karşınızdaki kişi", body: "Bazı senaryolarda karşınızdaki kişinin kadın ya da erkek olmasını seçebilirsiniz; ses ve görünüm buna göre değişir.", side: "left" },
      { target: tid("permission-gate"), title: "Sesli ya da yazılı", body: "Mikrofonla konuşabilir ya da yazarak prova yapabilirsiniz. Kamera isteğe bağlıdır; görüntünüz cihazınızdan çıkmaz.", side: "left" },
    ],
  },
  {
    id: "prova",
    match: (p) => p.startsWith("/session/"),
    label: "Prova ekranı turu",
    steps: [
      { target: tour("sol-panel"), title: "Karşınızdaki kişi", body: "Karakterin yüz ifadesi ve duygu çizgisi konuşma boyunca değişir. Konuşurken sözünü keserseniz bu “araya girme” sayılır.", side: "right" },
      { target: tid("coach-toggle"), title: "Canlı koç", body: "Açarsanız koç, konuşma sırasında kısa ve sessiz ipuçları verir. Varsayılan olarak kapalıdır.", side: "top" },
      { target: tour("sag-panel"), title: "Canlı transkript", body: "Söyledikleriniz ve karakterin cevapları burada yazıya dökülür. Kimlik, telefon gibi bilgiler yapay zekâya gitmeden maskelenir.", side: "left" },
      { target: tid("timer"), title: "Süre", body: "Hedef süreyi gösterir. Süre biraz aşılırsa konuşma kendiliğinden biter.", side: "bottom" },
      { target: tid("finish"), title: "Bitir ve karneyi al", body: "Hazır olduğunuzda bitirin; karneniz kısa sürede hazırlanır ve kanıt denetçisi tarafından kontrol edilir.", side: "bottom" },
      { target: tid("begin"), title: "Başlayalım", body: "Geri sayımdan sonra konuşma başlar. Bol şans!", side: "top" },
    ],
  },
  {
    id: "antrenor",
    match: (p) => p === "/antrenor",
    label: "Antrenör turu",
    steps: [
      { target: tid("trainer-plan"), title: "Size özel plan", body: "Antrenör son provalarınızı inceleyip odaklanmanız gereken adımları ve küçük alıştırmalar önerir. Yapay zekâya yalnızca toplu sayılar gider.", side: "bottom" },
      { target: tid("trainer-steps"), title: "Adım adım başarı", body: "Her iletişim adımını ne sıklıkla yerine getirdiğinizi gösterir. Kısa çubuklar çalışmanız gereken yerlerdir.", side: "top" },
      { target: tid("trainer-scoreline"), title: "Gelişim çizgisi", body: "Puanlarınızın zaman içindeki değişimi.", side: "top" },
      { target: tid("trainer-start"), title: "Sıradaki prova", body: "Önerilen senaryoya tek tıkla başlayın.", side: "top" },
      { target: tid("trainer-empty"), title: "Henüz prova yok", body: "Birkaç prova yaptıktan sonra antrenör size özel bir plan hazırlar.", side: "top" },
    ],
  },
  {
    id: "egitmen",
    match: (p) => p === "/egitmen",
    label: "Eğitmen paneli turu",
    steps: [
      { target: tid("waiting-count"), title: "Onay bekleyen karneler", body: "Öğrencilerin provaları burada listelenir. Karneyi açıp düzeltebilir, not yazıp onaylayabilirsiniz.", side: "bottom" },
      { target: tid("attention-flags"), title: "Dikkat işaretleri", body: "Düşük puan, çok kısa konuşma gibi durumlar önceden işaretlenir; önce bunlara bakabilirsiniz.", side: "bottom" },
      { target: tid("open-studio"), title: "Senaryo stüdyosu", body: "Kendi vakanızı birkaç cümleyle tarif edin; yapay zekâ senaryoyu hazırlar, deneme konuşmasıyla sınar, siz onaylayınca yayınlanır.", side: "bottom" },
    ],
  },
  {
    id: "studyo",
    match: (p) => p === "/egitmen/senaryo",
    label: "Senaryo stüdyosu turu",
    steps: [
      { target: tid("studio-form"), title: "Vakayı tarif edin", body: "Tür, zorluk ve birkaç cümlelik bir tarif yeterli. Gerçek kişi, kurum ya da hasta bilgisi yazmayın.", side: "bottom" },
      { target: tid("studio-generate"), title: "Üret ve sına", body: "Senaryo üretilir, ardından sanal bir öğrenciyle kısa bir deneme konuşması yapılarak tutarlılığı kontrol edilir.", side: "top" },
      { target: tid("studio-published"), title: "Yayındaki senaryolar", body: "Kaydettiğiniz senaryolar öğrencilerin listesinde “Eğitmen senaryosu” etiketiyle görünür; buradan kaldırabilirsiniz.", side: "top" },
    ],
  },
];

export function tourFor(path: string): TourDef | null {
  return TOURS.find((t) => t.match(path)) ?? null;
}
