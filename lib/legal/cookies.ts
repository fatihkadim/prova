// Uygulamanın tarayıcıda sakladığı HER şey (çerez + yerel depolama). Çerez politikası bu listeden üretilir;
// yeni bir çerez ya da depolama anahtarı eklenirse buraya da eklenmelidir (tests/unit/legal-cookies.test.ts denetler).

export type StorageKind = "Çerez (httpOnly)" | "Çerez" | "Yerel depolama (localStorage)" | "Oturum depolaması (sessionStorage)";
export type CookieCategory = "Zorunlu" | "İşlevsel (tercih)";

export interface StoredItem {
  name: string;
  kind: StorageKind;
  category: CookieCategory;
  purpose: string;
  content: string;
  duration: string;
  party: "Birinci taraf";
  personal: boolean;
}

export const STORED_ITEMS: StoredItem[] = [
  {
    name: "prova-cihaz", kind: "Çerez (httpOnly)", category: "Zorunlu", party: "Birinci taraf", personal: true,
    purpose: "Açık rızanızı ve karnelerinizin bu cihaza ait olduğunu tanımak. Bu çerez olmadan karneleriniz size gösterilemez.",
    content: "Rastgele üretilmiş cihaz kimliği. Sunucuda yalnızca bu kimliğin geri döndürülemez özeti (SHA-256) tutulur; adınız ya da başka bir bilginiz yoktur.",
    duration: "1 yıl ya da rızanızı geri çekene kadar (geri çekince silinir)",
  },
  {
    name: "prova-rol", kind: "Çerez", category: "Zorunlu", party: "Birinci taraf", personal: false,
    purpose: "Giriş ekranında seçtiğiniz rolü (öğrenci / eğitmen) hatırlamak ve size uygun ekranları göstermek.",
    content: "\"ogrenci\" ya da \"egitmen\"",
    duration: "1 yıl",
  },
  {
    name: "prova-ad", kind: "Çerez", category: "Zorunlu", party: "Birinci taraf", personal: true,
    purpose: "Eğitmenin adını ekranda ve karne erişim kayıtlarında göstermek (öğrenciler için boştur).",
    content: "Eğitmenin girdiği ad (en fazla 60 karakter)",
    duration: "1 yıl",
  },
  {
    name: "prova-egitmen", kind: "Çerez (httpOnly)", category: "Zorunlu", party: "Birinci taraf", personal: true,
    purpose: "Eğitmen girişinin sunucu tarafından doğrulandığını kanıtlamak. Karnelere eğitmen olarak erişim yalnızca bu çerezle verilir; öğrenciler için yoktur.",
    content: "Eğitmenin adı, bitiş zamanı ve sunucunun gizli anahtarla attığı imza (HMAC-SHA256). Şifre içermez.",
    duration: "30 gün ya da kullanıcı rolüne geçene kadar",
  },
  {
    name: "prova-theme", kind: "Yerel depolama (localStorage)", category: "İşlevsel (tercih)", party: "Birinci taraf", personal: false,
    purpose: "Seçtiğiniz açık / koyu temayı hatırlamak.",
    content: "\"light\" ya da \"dark\"",
    duration: "Siz silene kadar (tarayıcı ayarlarından)",
  },
  {
    name: "prova-self-rating:<karne>", kind: "Yerel depolama (localStorage)", category: "İşlevsel (tercih)", party: "Birinci taraf", personal: true,
    purpose: "Karneyi görmeden önce verdiğiniz öz değerlendirme puanını yalnızca bu cihazda saklamak; sunucuya gönderilmez.",
    content: "1–5 arası puan",
    duration: "Siz silene kadar",
  },
  {
    name: "prova-tur:<sayfa>", kind: "Yerel depolama (localStorage)", category: "İşlevsel (tercih)", party: "Birinci taraf", personal: false,
    purpose: "Tanıtım turunu gördüğünüzü hatırlamak; tur her açılışta yeniden başlamasın.",
    content: "\"1\"",
    duration: "Siz silene kadar",
  },
  {
    name: "prova-cerez-bilgi", kind: "Yerel depolama (localStorage)", category: "İşlevsel (tercih)", party: "Birinci taraf", personal: false,
    purpose: "Çerez bilgilendirmesini kapattığınızı hatırlamak.",
    content: "Metin sürümü",
    duration: "Siz silene kadar",
  },
  {
    name: "prova-otomatik-dinleme", kind: "Yerel depolama (localStorage)", category: "İşlevsel (tercih)", party: "Birinci taraf", personal: false,
    purpose: "Konuşma ekranındaki \"Otomatik dinleme\" tercihinizi hatırlamak (kapalıyken mikrofon yalnızca daireye basınca dinler).",
    content: "\"1\" ya da \"0\"",
    duration: "Siz silene kadar",
  },
  {
    name: "prova-onayla-gonder", kind: "Yerel depolama (localStorage)", category: "İşlevsel (tercih)", party: "Birinci taraf", personal: false,
    purpose: "\"Göndermeden önce onayla\" tercihinizi hatırlamak (açıkken sesli cümleniz karaktere gitmeden önce ekranda bekler).",
    content: "\"1\" ya da \"0\"",
    duration: "Siz silene kadar",
  },
  {
    name: "prova-cv:<senaryo>", kind: "Oturum depolaması (sessionStorage)", category: "Zorunlu", party: "Birinci taraf", personal: true,
    purpose: "CV'ye dayalı mülakatta, yüklediğiniz CV'den çıkarılan soru planını prova bitene kadar bu sekmede tutmak. CV dosyanız ve metni sunucuda saklanmaz.",
    content: "Kısa profil, öne çıkan maddeler ve mülakat soruları",
    duration: "Sekme kapanınca silinir",
  },
  {
    name: "prova-acilis", kind: "Oturum depolaması (sessionStorage)", category: "İşlevsel (tercih)", party: "Birinci taraf", personal: false,
    purpose: "Açılış animasyonunun bu sekmede bir kez gösterildiğini hatırlamak; her sayfada tekrar oynamasın.",
    content: "\"1\"",
    duration: "Sekme kapanınca silinir",
  },
  {
    name: "prova-canli-koc", kind: "Yerel depolama (localStorage)", category: "İşlevsel (tercih)", party: "Birinci taraf", personal: false,
    purpose: "Prova ayarlarındaki \"Canlı koç\" tercihinizi hatırlamak.",
    content: "\"1\" ya da \"0\"",
    duration: "Siz silene kadar",
  },
  {
    name: "prova-karneye-git", kind: "Oturum depolaması (sessionStorage)", category: "Zorunlu", party: "Birinci taraf", personal: false,
    purpose: "Prova bitince kaydedilen karnenin adresini birkaç saniyeliğine tutmak; sayfa o sırada yenilenirse karne yine açılsın.",
    content: "Karne adresi ve zaman",
    duration: "Karne açılınca silinir (en geç sekme kapanınca)",
  },
  {
    name: "prova-motion", kind: "Oturum depolaması (sessionStorage)", category: "İşlevsel (tercih)", party: "Birinci taraf", personal: false,
    purpose: "Bilgisayarınız animasyonlara yetişemiyorsa arka plan hareketini bu sekmede durdurmak.",
    content: "\"low\"",
    duration: "Sekme kapanınca silinir",
  },
];

/** Çerez bilgilendirmesinin sürümü: liste değişince bilgilendirme yeniden gösterilir. */
export const COOKIE_NOTICE_VERSION = "2026-11-28";
export const COOKIE_NOTICE_KEY = "prova-cerez-bilgi";
