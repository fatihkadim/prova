# Karakter görselleri

- `*.svg` — elle çizilmiş basit avatarlar (yedek).
- `*.webp` — **sentetik** portre fotoğrafları. Gerçek bir kişiye ait değildir; bütün senaryolar sentetiktir.

## Fotoğrafların üretimi (28 Kasım 2026)

- Model: OpenAI `gpt-image-2`, 1024×1024, kalite `medium`.
- Her karakter için önce nötr bir temel portre (`<ad>-sakin`) üretildi; diğer 6 duygu bu portreden
  düzenleme (edit) ile türetildi: aynı yüz, saç, kıyafet, arka plan; yalnızca yüz ifadesi değişti.
- Ardından yüze odaklı kare kırpılıp 512×512 webp'ye (kalite 80) çevrildi.

| Karakter | Tarif |
|---|---|
| Elif (34) | Öğretmen, omuz hizasında koyu kahve saç, uykusuz ve yorgun; gri hırka, petrol yeşili üst |
| Derya (45) | Esnaf, topuz koyu saç, birkaç beyaz tel; lacivert bluz |
| Selin (42) | Lojistik şirketinde operasyon direktörü, kısa açık kahve küt saç, ince çerçeveli gözlük; lacivert ceket, beyaz gömlek |
| Emre (36) | Elif'in erkek karşılığı (oğlu): öğretmen, dağınık kısa koyu saç, hafif sakal, uykusuz; gri kazak, petrol yeşili tişört |
| Murat (45) | Derya'nın erkek karşılığı (oğlu): esnaf, kenarları kırlaşmış kısa siyah saç, kalın bıyık; lacivert iş ceketi |
| Serkan (44) | Selin'in erkek karşılığı: operasyon direktörü, kısa düzgün kahve saç, ince çerçeveli gözlük; lacivert ceket, beyaz gömlek |
| Mülakatçı, kadın (44) | İnsan kaynakları müdürü, omuz hizasında koyu saç; antrasit ceket, krem bluz. Yalnızca `mulakatci-kadin-sakin.webp` |
| Mülakatçı (46) | İnsan kaynakları müdürü, kısa koyu saç, şakaklarda beyaz, kısa sakal; antrasit ceket, açık mavi gömlek. Sahne modunda duygu hep "sakin" olduğu için yalnızca `mulakatci-sakin.webp` var |

Duygular: sakin, endiseli, uzgun, agliyor, ofkeli, sokta, rahatlamis.
Vaka sayfasında karşı kişi kadın ya da erkek seçilebilir; her seçeneğin görseli senaryodaki `counterparts[].avatar` adıyla bulunur.
Uygulama önce `.webp`, yoksa `.svg`, o da yoksa baş harfi gösterir (`components/CharacterAvatar.tsx`).
