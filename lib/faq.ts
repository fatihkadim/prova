// Sıkça sorulan sorular. Bir ajan siteyi gezip kodla doğrulayarak hazırladı (28 Kasım 2026);
// her cevabın dayandığı dosyalar `sources` alanındadır. Özellik değişirse ilgili cevabı da güncelleyin.

export type FaqCategory = "baslangic" | "prova" | "karne" | "egitmen" | "gizlilik";

export const FAQ_CATEGORIES: { id: FaqCategory; label: string }[] = [
  { id: "baslangic", label: "Başlangıç" },
  { id: "prova", label: "Prova sırasında" },
  { id: "karne", label: "Karne ve antrenör" },
  { id: "egitmen", label: "Eğitmenler" },
  { id: "gizlilik", label: "Gizlilik ve veriler" },
];

export interface FaqItem {
  id: string;
  category: FaqCategory;
  q: string;
  a: string;
  link: { href: string; label: string } | null;
  sources: string[];
}

export const FAQ: FaqItem[] = [
  {
    "id": "uygulama-nedir",
    "category": "baslangic",
    "q": "Prova nedir, ne işe yarar?",
    "a": "Prova, zor bir konuşmayı gerçek bir insanın karşısına çıkmadan önce sanal bir karakterle denemenizi sağlayan bir iletişim becerisi koçudur. Üç mod var: Zor Konuşma (hasta yakınına kötü haber verme, SPIKES karnesi), Sahne (mülakat ve sunum) ve Satış (itiraz eden müşteriyle görüşme). Bütün karakterler ve vakalar kurgusaldır. Prova bir eğitim aracıdır; son değerlendirme eğitmene aittir.",
    "link": {
      "href": "/",
      "label": "Senaryolara göz at"
    },
    "sources": [
      "app/page.tsx (/)",
      "app/case/[scenarioId]/page.tsx (/case/zk-kritik-baba)",
      "lib/scenarios/*.json",
      "app/kvkk/page.tsx (bölüm 2)"
    ]
  },
  {
    "id": "hesap-gerekir-mi",
    "category": "baslangic",
    "q": "Kayıt olmam ya da şifre girmem gerekiyor mu?",
    "a": "Hayır. Giriş ekranında yalnızca kullanıcı (öğrenci) ya da eğitmen olduğunuzu seçersiniz; deneme sürümünde şifre yoktur ve rolü istediğiniz zaman değiştirebilirsiniz. Öğrenciden ad, e-posta ya da telefon istenmez; karneleriniz tarayıcınıza yerleştirilen rastgele bir cihaz kimliğine bağlanır. Eğitmenler yalnızca bir ad yazar.",
    "link": {
      "href": "/gizlilik",
      "label": "Gizlilik Politikası"
    },
    "sources": [
      "app/giris/page.tsx (/giris)",
      "app/onay/page.tsx (/onay)",
      "app/cerezler/page.tsx (prova-cihaz, prova-rol, prova-ad)"
    ]
  },
  {
    "id": "ilk-prova-nasil",
    "category": "baslangic",
    "q": "İlk provamı nasıl yaparım, ne kadar sürer?",
    "a": "Ana sayfadan bir senaryo seçin; vaka özetini, rolünüzü ve konuşmayı kimin başlatacağını okuyun, karşınızdaki kişiyi (kadın ya da erkek) seçin. İlk provadan önce bir kez aydınlatma özetini okuyup iki açık rıza verirsiniz; bunlar olmadan prova başlamaz. “Konuşmayı başlat”a basınca 3-2-1 sayılır ve konuşma başlar. Her senaryonun bir hedef süresi vardır (ör. 8 ya da 10 dakika); süre dolunca uyarı çıkar ve 1 dakika sonra konuşma kendiliğinden biter, isterseniz daha önce “Bitir · karneyi al” ile bitirebilirsiniz.",
    "link": {
      "href": "/onay",
      "label": "Veriler ve onay ekranı"
    },
    "sources": [
      "app/case/[scenarioId]/page.tsx (/case/zk-kritik-baba)",
      "components/CounterpartPicker.tsx",
      "app/session/[scenarioId]/page.tsx (onay yönlendirmesi)",
      "app/onay/page.tsx (/onay)",
      "components/SessionRunner.tsx (süre, Bitir, geri sayım)"
    ]
  },
  {
    "id": "sesli-yazili-mod",
    "category": "prova",
    "q": "Mikrofonum yoksa ya da konuşamıyorsam yazarak prova yapabilir miyim?",
    "a": "Evet. Sesli prova için mikrofon izni gerekir; mikrofon yoksa vaka sayfasındaki “Yazılı modla başla” ile yazarak devam edebilirsiniz. Sesli provada mikrofon ya da canlı ses tanıma çalışmazsa uygulama kendiliğinden yazılı moda geçer; karakter ve karne aynı şekilde çalışır. Yazılı modda konuşma hızı, duraklama gibi zamana dayalı ölçümler yapılmaz. İzni yanlışlıkla reddettiyseniz adres çubuğundaki kilit simgesinden yeniden verebilirsiniz.",
    "link": null,
    "sources": [
      "components/PermissionGate.tsx",
      "components/SessionRunner.tsx (switchToText)",
      "app/report/[sessionId]/page.tsx (“Yazılı mod: zamana dayalı metrikler ölçülmedi.”)",
      "/case/zk-kritik-baba"
    ]
  },
  {
    "id": "araya-girme",
    "category": "prova",
    "q": "Karakter konuşurken sözünü kesersem ne olur?",
    "a": "Sustuğunuzda yaklaşık 1 saniye sonra karakter cevap verir; alttaki ışık kimin sırası olduğunu gösterir. Zor Konuşma ve Satış modlarında karakter konuşurken sözünü keserseniz karakter, gerçek bir insan gibi cümlesinin ortasında durup sizi dinler ve bu “araya girme” olarak sayılır. Hoparlör yankısı ya da gürültü olduğu anlaşılan sesler araya girme sayılmaz. Araya girmeler karnedeki duygu çizgisinde işaretlenir.",
    "link": null,
    "sources": [
      "components/SessionRunner.tsx (barge-in, yankı kontrolü, nasıl yapılır metni)",
      "lib/config.ts (THRESHOLDS.vad.minSilenceMs, interruption*)",
      "app/report/[sessionId]/page.tsx (araya girme işaretleri)"
    ]
  },
  {
    "id": "canli-koc",
    "category": "prova",
    "q": "“Canlı koç” nedir, açmalı mıyım?",
    "a": "Canlı koç, prova sırasında karakter cevap verdikten sonra ekranda beliren kısa bir ipucudur (ör. jargon yerine günlük dil kullanmak, karşınızdakinin duygusuna yanıt vermek). Varsayılan olarak kapalıdır, yalnızca siz açarsanız çalışır. Ses çıkarmaz, konuşmayı bekletmez ve ipucu birkaç saniye sonra kendiliğinden kaybolur. Açıkken konuşmanın yalnızca son satırları, kişisel bilgiler maskelenerek yapay zekâya gönderilir.",
    "link": null,
    "sources": [
      "components/CoachWhisper.tsx",
      "lib/agents/coach.ts",
      "app/api/coach/route.ts (history.slice(-12), maskLines)",
      "components/SessionRunner.tsx (coachOn varsayılan false)",
      "app/gizlilik/page.tsx (bölüm 4)"
    ]
  },
  {
    "id": "karne-nasil-hazirlanir",
    "category": "karne",
    "q": "Karnem nasıl hazırlanıyor, puan neye göre veriliyor?",
    "a": "Provayı bitirince yapay zekâ konuşma metninize bakarak karneyi yazar. Karnedeki her alıntı konuşma metninde otomatik aranır; bulunamazsa “kanıt doğrulanamadı” olarak işaretlenir ve puana katılmaz. Ardından ikinci bir yapay zekâ (kanıt denetçisi) karneyi metinle karşılaştırır, yaptığı düzeltmeler gerekçesiyle gösterilir. 1–5 arası puan adımlardan hesaplanır: yapıldı tam, kısmen yarım puan, kanıtsız adım sıfır sayılır. Ayrıntıları görmeden önce kendinizi 1–5 arası puanlamanız istenir; bu puan yalnızca tarayıcınızda tutulur.",
    "link": null,
    "sources": [
      "components/SessionRunner.tsx (finish akışı)",
      "lib/agents/verifier.ts",
      "lib/evidence.ts (isUnsupported)",
      "lib/self-rating.ts (systemScore)",
      "components/EvidenceReview.tsx",
      "components/SurveyGate.tsx",
      "components/SelfRating.tsx",
      "app/gizlilik/page.tsx (bölüm 5)",
      "app/cerezler/page.tsx (prova-self-rating)"
    ]
  },
  {
    "id": "eski-karnelerim",
    "category": "karne",
    "q": "Eski karnelerimi nerede görürüm? Başka bir bilgisayardan açabilir miyim?",
    "a": "“Karnelerim” sayfası bu cihaz ve tarayıcıda yaptığınız provaları en yenisi üstte listeler; her karnenin “Onaylı” ya da “Onay bekliyor” durumu görünür ve karne sayfasından transkripti indirebilirsiniz. Karneler bir hesaba değil tarayıcıdaki cihaz çerezine bağlıdır; çerezleri silerseniz ya da başka bir cihaz/tarayıcı kullanırsanız eski karnelerinizi oradan göremezsiniz (bu karneler saklama süresi sonunda kendiliğinden silinir). Karnede kendi sesinizi dinleme özelliği yalnızca aynı sekmede, sekme kapanana kadar çalışır.",
    "link": {
      "href": "/karneler",
      "label": "Karnelerim"
    },
    "sources": [
      "app/karneler/page.tsx (/karneler)",
      "app/report/[sessionId]/page.tsx (Transkripti indir)",
      "app/gizlilik/page.tsx (bölüm 7)",
      "app/cerezler/page.tsx (bölüm 7)",
      "app/kvkk/page.tsx (bölüm 4)",
      "lib/audio/session-audio.ts"
    ]
  },
  {
    "id": "kisisel-antrenor",
    "category": "karne",
    "q": "Kişisel antrenör ne yapıyor?",
    "a": "Antrenör, bu cihazda yaptığınız provaların karnelerini birlikte okur; güçlü ve gelişmesi gereken yönlerinizi, en fazla üç odak noktalı bir çalışma planını ve önerilen sıradaki provayı gösterir. Puan gelişimi, adım adım başarı, konuşma hızı, dolgu kelimesi ve uzun duraklama özetleri de buradadır; gelişim çizgisi için en az iki puanlı prova gerekir. Yapay zekâya yalnızca toplu sayılar gider, konuşmalarınızın metni gönderilmez.",
    "link": {
      "href": "/antrenor",
      "label": "Antrenör"
    },
    "sources": [
      "app/antrenor/page.tsx (/antrenor)",
      "components/TrainerPlanView.tsx",
      "lib/agents/trainer.ts",
      "lib/agents/trainer-core.ts"
    ]
  },
  {
    "id": "egitmen-inceleme-onay",
    "category": "egitmen",
    "q": "Eğitmen olarak karneleri nasıl inceleyip onaylarım?",
    "a": "Giriş ekranında adınızı yazıp “Eğitmen olarak gir”i seçin. Eğitmen panelinde bütün karneler listelenir; “Düşük puan”, “Çok kısa”, “Konuşma yok” gibi işaretler önce hangisine bakacağınızı gösterir. Karneyi açıp “İncele ve onayla” ile adımların durumunu düzeltebilir, not yazıp “Onayla”ya basabilirsiniz; öğrenci karnesinde “Onaylı” durumunu ve notunuzu görür. Her görüntüleme ve onay, öğrencinin de görebildiği erişim kaydına yazılır. Deneme sürümünde eğitmen girişi şifreyle korunmaz; kurumun canlı kullanımdan önce güçlü bir kimlik doğrulama eklemesi gerekir.",
    "link": {
      "href": "/egitmen",
      "label": "Eğitmen paneli"
    },
    "sources": [
      "app/giris/page.tsx (/giris)",
      "app/egitmen/page.tsx (/egitmen)",
      "lib/agents/assistant.ts (listFlags)",
      "components/InstructorForm.tsx",
      "app/report/[sessionId]/page.tsx (erişim kaydı)",
      "app/gizlilik/page.tsx (bölüm 6–7)"
    ]
  },
  {
    "id": "egitmen-asistani",
    "category": "egitmen",
    "q": "Eğitmen asistanı karneyi benim yerime onaylar mı?",
    "a": "Hayır. Eğitmen asistanı bir karneyi incelerken size not taslağı, dikkat edilecek noktalar ve adım önerileri hazırlar; hiçbir şeyi kendisi kaydetmez. Taslağı not kutusuna alıp düzenleyebilir, önerileri tek tek uygulayabilirsiniz; karar ve onay her zaman sizindir. Asistanı çalıştırmak da karnenin erişim kaydına yazılır.",
    "link": null,
    "sources": [
      "components/InstructorForm.tsx",
      "lib/agents/assistant.ts",
      "app/report/[sessionId]/page.tsx (ACTION_TEXT.asistan)",
      "app/gizlilik/page.tsx (bölüm 5)"
    ]
  },
  {
    "id": "senaryo-uretici",
    "category": "egitmen",
    "q": "Kendi senaryomu ekleyebilir miyim?",
    "a": "Evet, eğitmen panelindeki “Senaryo üret” ile. Modu (Zor Konuşma ya da Satış), karşıdaki kişinin cinsiyetini, isterseniz başlangıç zorluğunu ve süreyi (5–12 dakika) seçip durumu en fazla 2000 karakterle anlatırsınız. Ajan karakteri, gizli bilgileri ve soruları yazar; alanlar kodla doğrulanır ve simüle bir öğrenci karakterle 3 turluk deneme konuşması yapar. Siz “Kaydet ve yayınla” demeden senaryo hiçbir öğrenciye görünmez. Gerçek hasta ya da müşteri bilgisi yazmayın; silinen bir senaryoyla yapılmış eski karneler açılmaya devam eder.",
    "link": {
      "href": "/egitmen/senaryo",
      "label": "Senaryo üretici"
    },
    "sources": [
      "components/ScenarioStudio.tsx",
      "app/egitmen/senaryo/page.tsx (/egitmen/senaryo)",
      "lib/agents/scenario.ts",
      "lib/scenarios/schema.ts",
      "lib/scenarios/custom.ts"
    ]
  },
  {
    "id": "ses-ve-kamera",
    "category": "gizlilik",
    "q": "Sesim ve kamera görüntüm kaydediliyor mu?",
    "a": "Ses kaydınız sunucuya yazılmaz; yalnızca prova sırasında tarayıcı sekmenizin belleğinde durur. Söylediklerinizi yazıya çevirmek ve konuşma hızı gibi ölçümleri hesaplamak için konuşma tanıma hizmetine gönderilir; sizi tanımak için kullanılmaz. Kamera isteğe bağlıdır: açarsanız görüntünüz tarayıcınızdan hiç çıkmaz, cihazınızda yalnızca “kameraya bakma oranı” hesaplanıp karneye yazılır ve yüz tanıma yapılmaz. Bunun için gereken model dosyaları jsDelivr ve Google Cloud Storage üzerinden indirilir; bu sırada bu hizmetler IP adresinizi görür.",
    "link": {
      "href": "/kvkk",
      "label": "KVKK Aydınlatma Metni"
    },
    "sources": [
      "app/kvkk/page.tsx (bölüm 3–4)",
      "app/gizlilik/page.tsx (bölüm 3–4)",
      "app/onay/page.tsx (/onay)",
      "components/PermissionGate.tsx",
      "components/CameraPreview.tsx"
    ]
  },
  {
    "id": "verilerimi-silme",
    "category": "gizlilik",
    "q": "Karnelerim ne kadar saklanıyor, nasıl silerim?",
    "a": "Karneler şifreli (AES-256-GCM) saklanır ve varsayılan olarak 90 gün sonra kendiliğinden silinir; bu süreyi kurum değiştirebilir. Her karnenin altındaki “Bu karneyi sil” ile tek bir karneyi silebilirsiniz. “Karnelerim” sayfasındaki “Onayımı geri çek ve bütün karnelerimi sil” ile rızanızı geri çeker, bu cihazdaki bütün karnelerinizi hemen silersiniz. İki işlem de ikinci bir onay ister ve geri alınamaz; geri çekme o ana kadar yapılan işlemleri etkilemez.",
    "link": {
      "href": "/karneler",
      "label": "Karnelerim ve verilerim"
    },
    "sources": [
      "lib/config.ts (RETENTION_DAYS varsayılan 90)",
      "app/karneler/page.tsx (/karneler)",
      "components/DeleteDataButton.tsx",
      "app/report/[sessionId]/page.tsx (Bu karnenin verileri)",
      "app/onay/page.tsx (/onay)",
      "app/gizlilik/page.tsx (bölüm 6)"
    ]
  },
  {
    "id": "yurt-disi-ve-maskeleme",
    "category": "gizlilik",
    "q": "Konuşmalarım yurt dışına gönderiliyor mu? Kimlik bilgilerim ne oluyor?",
    "a": "Prova sırasında sesiniz ve maskelenmiş konuşma metniniz; sesi yazıya çevirmek, karakterin cevabını ve karneyi üretmek için yapay zekâ hizmet sağlayıcılarına gönderilir, bu sağlayıcılar yurt dışında olabilir. Hangi sağlayıcıların etkin olduğu onay ekranında ve Aydınlatma Metni'nde yazar; bu aktarım için ayrı bir açık rıza istenir. Konuşma metnindeki T.C. kimlik numarası, telefon, e-posta ve IBAN, kaydedilmeden ve yapay zekâya gönderilmeden önce maskelenir; ancak sesiniz yazıya çevrilmek üzere maskelenmeden gider, bu yüzden provada gerçek kişilere ait bilgi söylemeyin. Seslendirme hizmetine yalnızca karakterin cümleleri gider.",
    "link": {
      "href": "/kvkk",
      "label": "Aydınlatma Metni (bölüm 10)"
    },
    "sources": [
      "app/onay/page.tsx (/onay)",
      "app/kvkk/page.tsx (bölüm 3, 10)",
      "lib/privacy/processors.ts",
      "lib/privacy/mask.ts",
      "app/gizlilik/page.tsx (bölüm 4)"
    ]
  }
];

/** Aramada "ı/i, ş/s, ğ/g…" farkı gözetilmez; harf sayısı korunur (vurgulama için). */
export function fold(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}
