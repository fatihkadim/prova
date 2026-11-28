# KVKK uyum kontrol listesi (yayına almadan önce)

Prova'daki hukuki metinler (`/kvkk`, `/gizlilik`, `/cerezler`, `/onay`) uygulamanın **gerçek davranışına göre** yazıldı ve hizmet sağlayıcı listesi `.env` yapılandırmasından otomatik üretiliyor. Ancak bazı yükümlülükler yazılımla yerine getirilemez; kurumun kendisinin yapması gerekir. Bu liste onları toplar.

> **Önemli:** Bu metinler bir hukuk danışmanının incelemesinin yerini tutmaz. Yayına almadan önce bir KVKK uzmanı avukata okutun (madde 12).

Durum işaretleri: ☐ yapılmadı · ☑ yapıldı

## A. Zorunlu — bunlar olmadan yayına alınmamalı

| # | Yapılacak | Neden / dayanak | Nerede |
|---|---|---|---|
| 1 | ☐ `.env` içindeki bütün `LEGAL_*` alanlarını doldurun (unvan, adres, KEP, e-posta, telefon, MERSİS, VERBİS durumu, barındırma yeri). Sayfalarda **sarı yer tutucu kalmamalı**. | KVKK m.10/1-a: veri sorumlusunun kimliği. Aydınlatma Tebliği m.5. | `.env.example` → "Hukuki metinler" |
| 2 | ☐ **Eğitmen girişine gerçek kimlik doğrulama ekleyin** (parola, kurumsal tek oturum açma vb.). Bugün rol seçimi şifresizdir: "Eğitmen" seçen herkes bütün karneleri görebilir. | KVKK m.12/1: yetkisiz erişimi önleyecek teknik tedbir. Metinler "kurumun yetkilendirdiği eğitmenler" der; bu sözün doğru olması için yetkilendirme şarttır. | `lib/role.ts`, `middleware.ts` |
| 3 | ☐ Yurt dışındaki her sağlayıcıyla (OpenAI, ElevenLabs, ve kullanılıyorsa Anthropic / Google) **Kurulun standart sözleşmesini** imzalayın (veri sorumlusundan veri işleyene: **Modül 2**). İmzadan sonra **5 iş günü içinde** Kurula bildirin; tarihi `LEGAL_SCC_NOTICE`'a yazın. | KVKK m.9/4-5 (7499 s. Kanunla değişik, 1 Haziran 2024'ten beri). Yönetmelik (RG 10.07.2024, 32598). Bildirmemek idari para cezası sebebidir. | Kurul web sitesi → Standart Sözleşmeler |
| 4 | ☐ **Freya**'nın verileri nerede işlediğini sözleşmeyle teyit edin. Yurt dışıysa madde 3'ü Freya için de yapın; Türkiye'deyse `lib/privacy/processors.ts` içinde `abroad: false` yapın. | Metin şu an "işleme yeri sözleşmeyle teyit edilmelidir" diyor. | `lib/privacy/processors.ts` |
| 5 | ☐ Sağlayıcı hesaplarında **verilerin modeli eğitmek için kullanılmamasını** ve mümkünse **sıfır saklama** (zero data retention) ayarını açın; sözleşmede yazılı olduğunu kontrol edin. | Metinler bu konuda bugün **hiçbir söz vermiyor** (teyit edilmediği için). Ayarlar ve sözleşme teyit edilince Gizlilik Politikası'na "sağlayıcılar verilerinizi model eğitimi için kullanmaz" cümlesi eklenebilir; yurt dışı aktarım riskini azaltan güçlü bir güvencedir. | Sağlayıcı panelleri |
| 6 | ☐ **VERBİS** kayıt yükümlülüğünüzü belirleyin (çalışan sayısı / yıllık bilanço eşiği, ana faaliyet). Kayıtlıysanız envanteri bu işlemi kapsayacak şekilde güncelleyin. | KVKK m.16, Kurul eşik kararları. | `LEGAL_VERBIS` |
| 7 | ☐ **Kişisel veri saklama ve imha politikası** hazırlayın (VERBİS'e kayıtlı veri sorumluları için zorunlu). Rıza kayıtlarının saklama süresini burada belirleyin ve metindeki sarı alanı doldurun. | Silme Yönetmeliği m.5-6. | `app/kvkk/page.tsx` → "Saklama ve imha" tablosu |
| 8 | ☐ **Rıza kayıtlarının temizlenmesi:** uygulama rıza kayıtlarını (cihaz özeti + tarih) bugün süresiz tutuyor. Madde 7'deki süre belirlenince otomatik silme eklenmeli. | Silme Yönetmeliği; ölçülülük ilkesi (m.4). | `lib/privacy/consent.ts` |
| 9 | ☐ Canlı yayında **HTTPS** zorunlu olsun (`NODE_ENV=production` iken cihaz çerezi zaten `Secure`). `DATA_ENCRYPTION_KEY`'i güvenli yerde **yedekleyin**; kaybolursa karneler açılamaz. | KVKK m.12. | Sunucu ayarları |
| 10 | ☐ **Veri ihlali müdahale planı** yazın: kim fark eder, kim karar verir, Kurula 72 saat içinde bildirim, etkilenenlere bildirim. | KVKK m.12/5; Kurulun 24.01.2019 tarihli 2019/10 sayılı kararı. | Kurum içi prosedür |
| 11 | ☐ KVKK başvurularını (`LEGAL_EMAIL`, KEP, yazılı) takip edecek birini görevlendirin; **30 gün** içinde ücretsiz yanıt süresine uyun. | Başvuru Usul ve Esasları Tebliği (RG 10.03.2018). | Kurum içi prosedür |
| 12 | ☐ Metinleri bir **KVKK avukatına** okutun; özellikle: açık rızanın hizmet şartı olması (iki onay olmadan prova yapılamıyor), ses verisinin biyometrik sayılıp sayılmadığı değerlendirmesi, eğitim kurumu–öğrenci ilişkisinde hukuki sebep seçimi. | Kurul kararlarında "hizmetin rızaya bağlanması" tartışmalı bir konudur. | — |

## B. Kullanım şekline göre

| # | Yapılacak | Ne zaman |
|---|---|---|
| 13 | ☐ Reşit olmayan öğrencilerle kullanılacaksa **veli/vasi onayı** süreci kurun. | 18 yaş altı kullanıcı varsa |
| 14 | ☐ Barındırma sağlayıcısıyla (sunucu yurt dışındaysa) madde 3'teki süreci yapın; sunucu Türkiye'deyse `LEGAL_HOSTING`'e yazın. | Sunucu seçilince |
| 15 | ☐ Eğitmenlere gizlilik yükümlülükleri hakkında kısa bir bilgilendirme yapın (Gizlilik Politikası → "Eğitmenlerin sorumlulukları"). | İlk eğitmen hesabından önce |
| 16 | ☐ Eğitmenlerin ürettiği senaryolarda gerçek kişi / kurum adı kullanılmadığını denetleyin. | Senaryo stüdyosu kullanılıyorsa |
| 17 | ☐ Analiz / reklam aracı (Google Analytics vb.) eklemek isterseniz: önce açık rıza alan bir çerez yönetim paneli ekleyin, `lib/legal/cookies.ts` listesini güncelleyin. Bugün **hiçbiri yok**. | Böyle bir araç eklenirse |

## C. Metin güncellendiğinde

- Aydınlatma metni işlemeyi etkileyecek şekilde değişirse `lib/privacy/consent.ts` içindeki `CONSENT_VERSION`'ı artırın: bütün kullanıcılardan rıza yeniden istenir (karneleri silinmez).
- Yeni bir çerez ya da tarayıcı kaydı eklerseniz `lib/legal/cookies.ts`'e satır ekleyin ve `COOKIE_NOTICE_VERSION`'ı artırın. `tests/unit/legal-cookies.test.ts` eksik satırı yakalar.
- `.env`'de sağlayıcı değiştirirseniz metinler kendiliğinden güncellenir; ancak madde 3'teki sözleşme ve bildirim yeni sağlayıcı için de gerekir.

## Kaynaklar

- 6698 sayılı Kişisel Verilerin Korunması Kanunu (7499 sayılı Kanunla değişik m.6, m.9, m.18) — mevzuat.gov.tr
- Kişisel Verilerin Yurt Dışına Aktarılmasına İlişkin Usul ve Esaslar Hakkında Yönetmelik (RG 10.07.2024, 32598) — kvkk.gov.tr
- Standart sözleşmeler ve bildirim duyurusu — kvkk.gov.tr
- Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ (RG 10.03.2018)
- Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ (RG 10.03.2018)
- Kişisel Verilerin Silinmesi, Yok Edilmesi veya Anonim Hale Getirilmesi Hakkında Yönetmelik (RG 28.10.2017)
- Çerez Uygulamaları Hakkında Rehber — kvkk.gov.tr
- Kurulun 2019/10 sayılı veri ihlali bildirimi kararı
