// Senaryo bağlamı: aynı üç değerlendirme modu (Zor Konuşma/SPIKES, Satış/ikna, Sahne/mülakat) farklı hayat
// alanlarında kullanılır. Bağlam karakterin dilini, koçu ve karnenin sözcüklerini ayarlar; değerlendirme çerçevesi aynı kalır.
// İstemci ve sunucu ortak kullanır (dosya sistemi yok).
import type { Mode } from "@/lib/types";

export type ScenarioContext = "saglik" | "is" | "gundelik" | "satis" | "pazarlik" | "mulakat";
export const SCENARIO_CONTEXTS = ["saglik", "is", "gundelik", "satis", "pazarlik", "mulakat"] as const;

/** Bağlamı belirtilmemiş (hazır) senaryolar moduna göre: Zor Konuşma → sağlık, Satış → satış, Sahne → mülakat. */
export function contextOf(s: { mode: Mode; context?: ScenarioContext }): ScenarioContext {
  return s.context ?? (s.mode === "zor-konusma" ? "saglik" : s.mode === "satis" ? "satis" : "mulakat");
}

export interface UserType {
  id: ScenarioContext;
  mode: Mode;
  title: string;
  detail: string;
  examples: string[];
}

/** Kullanıcının kendi senaryosunda seçebildiği türler (ana sayfadaki modlarla aynı sırada gruplanır). */
export const USER_TYPES: UserType[] = [
  {
    id: "saglik", mode: "zor-konusma", title: "Sağlıkta zor konuşma",
    detail: "Hasta yakınına kötü haber, gecikmeyi açıklama, endişeli ya da öfkeli bir yakını sakinleştirme.",
    examples: [
      "Ameliyatı ertelenen bir hastanın kızına durumu açıklayacağım. Annesini sabahtan beri aç bekletmişler ve çok öfkeli.",
      "Yoğun bakımdaki yaşlı bir hastanın eşine, hastanın durumunun kötüleştiğini anlatacağım. Eşi durumu tam anlamamış.",
      "Acil serviste 4 saattir bekleyen bir hastanın oğlu sırasının neden gelmediğini soruyor ve bağırıyor.",
    ],
  },
  {
    id: "is", mode: "zor-konusma", title: "İş hayatında zor konuşma",
    detail: "Yöneticiye kötü haber, ekip arkadaşına olumsuz geri bildirim, işten çıkarma, gecikmeyi müşteriye açıklama.",
    examples: [
      "Yöneticime, liderliğini yaptığım projenin teslim tarihini iki hafta kaçıracağımızı söyleyeceğim. Geçen ay da bir gecikme olmuştu.",
      "Ekibimdeki deneyimli bir arkadaşa, toplantılarda başkalarının sözünü sürekli kestiğini ve ekibin bundan rahatsız olduğunu söyleyeceğim.",
      "Üç yıldır birlikte çalıştığım bir çalışana, bütçe kesintisi yüzünden pozisyonunun kaldırıldığını bildireceğim.",
    ],
  },
  {
    id: "gundelik", mode: "zor-konusma", title: "Günlük hayatta zor konuşma",
    detail: "Aileye ya da arkadaşa zor bir haber, komşu ya da ev arkadaşıyla anlaşmazlık, kırgınlığı konuşmak.",
    examples: [
      "Babama, aile şirketinde çalışmak yerine başka bir şehirde iş teklifini kabul ettiğimi söyleyeceğim. Çok bozulacağını biliyorum.",
      "Üst kattaki komşuma, gece geç saatlere kadar süren gürültü yüzünden uyuyamadığımı söyleyeceğim. Daha önce bir kez tartışmıştık.",
      "Ev arkadaşıma, faturaları ve temizliği hep benim üstlendiğimi, bunun böyle gitmeyeceğini anlatacağım.",
    ],
  },
  {
    id: "satis", mode: "satis", title: "Satış görüşmesi",
    detail: "Bir müşteriye ürün ya da hizmet sunmak, ihtiyacı keşfetmek, itirazı karşılamak, sonraki adımı almak.",
    examples: [
      "Küçük bir restoran zincirinin sahibine online sipariş yazılımımızı anlatacağım. Daha önce başka bir firmayla kötü deneyim yaşamış, fiyata çok takılıyor.",
      "Bir lojistik firmasının satın alma müdürüyle yıllık sözleşme yenileme görüşmesi yapacağım; rakip firma %15 daha ucuz teklif vermiş.",
      "Kurumsal bir müşteriye eğitim paketimizi sunacağım; karar verici değil, kararı yöneticisine götürecek ve çok soru soruyor.",
    ],
  },
  {
    id: "pazarlik", mode: "satis", title: "İkna ve pazarlık",
    detail: "Zam istemek, kira ya da fiyat pazarlığı, bir fikri yöneticiye kabul ettirmek, tedarikçiyle indirim konuşmak.",
    examples: [
      "Yöneticimle maaş zammı görüşmesi yapacağım. İki yıldır zam almadım, sorumluluklarım arttı ama şirket kemer sıkıyor.",
      "Ev sahibim kirayı %80 artırmak istiyor. Beş yıldır oturuyorum, hiç gecikmedim; makul bir artışta anlaşmak istiyorum.",
      "Yöneticime, ekibe haftada iki gün uzaktan çalışma hakkı verilmesini önereceğim. Kendisi ofiste çalışmayı çok önemsiyor.",
    ],
  },
  {
    id: "mulakat", mode: "sahne", title: "İş mülakatı",
    detail: "Belirli bir pozisyon ya da şirket için mülakat: insan kaynakları ya da yöneticinin soracağı sorular.",
    examples: [
      "Bir bankanın yazılım geliştirme bölümünde yeni mezun pozisyonu için ilk mülakatım var. Java ve SQL biliyorum, stajım yok.",
      "Bir e-ticaret şirketinde ürün yöneticisi pozisyonuna başvurdum; mühendislikten ürün yönetimine geçmek istiyorum.",
      "Bir hastanenin hasta hizmetleri bölümünde yönetici pozisyonu için mülakata gireceğim; daha önce ekip yönetmedim.",
    ],
  },
];

export const userType = (id: string | undefined | null) => USER_TYPES.find((t) => t.id === id);

/** Karnede ve koçta "satış" yerine kullanılacak sözcükler. */
export function salesWords(ctx: ScenarioContext): { steps: string; other: string } {
  return ctx === "pazarlik" ? { steps: "ikna adımı", other: "karşı tarafın" } : { steps: "satış adımı", other: "müşterinin" };
}
