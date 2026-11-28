# Test planı — tek tek kontrol listesi

Her satır tek başına çalıştırılabilir. Komutlar PowerShell'de proje klasöründen çalışır.
Bütün testler **mock sağlayıcılarla** çalışır: internet anahtarı gerekmez, gerçek LLM/TTS/STT çağrılmaz.

| Katman | Ne sınar | Hepsini çalıştır | Süre |
|---|---|---|---|
| Unit | Tek fonksiyon (metrikler, şemalar, ses, göz teması) | `npm run test:unit` | ~2 sn |
| Contract | Sağlayıcı cevaplarının biçimi | `npm run test:contract` | ~1 sn |
| Integration (INT) | API route'ları + metrik + kayıt, sunucu içinde | `npm run test:int` | ~3 sn |
| Smoke (SMOKE) | Her sayfa/özellik ayakta mı, gerçek tarayıcı | `npm run test:smoke` | ~1 dk |
| E2E | Kullanıcı akışları uçtan uca, gerçek tarayıcı | `npm run test:e2e` | ~1.5 dk |
| Hepsi | typecheck + lint + unit/contract/int + smoke + e2e | `npm run test:all` | ~3 dk |

**Tarayıcı:** Playwright kendi Chromium'u yoksa bilgisayardaki Chrome'u kullanır (indirme gerekmez).
**Sunucu:** Smoke/E2E testleri 3100 portunda ayrı bir dev sunucusu açar ve `.next-e2e` klasörüne derler; 3000'de açık dev sunucusunu bozmaz.
**Başarısız olursa:** `npx playwright show-report` ekran görüntüsünü ve adım adım izi (trace) açar.

---

## Smoke testleri — `tests/e2e/smoke.spec.ts`

Tek tek çalıştırmak için: `npx playwright test -g "SMOKE-05"`

| ✓ | ID | Ne kontrol eder |
|---|---|---|
| ☐ | SMOKE-01 | Ana sayfa açılır: başlık, iki mod kartı, senaryo kartları; konsolda hata yok |
| ☐ | SMOKE-02 | Mod geçişi: Sahne kartı Sahne senaryolarını, Zor Konuşma kartı kendi senaryolarını gösterir |
| ☐ | SMOKE-03 | Her senaryonun vaka sayfası (4 ayrı test): başlık, izin kartı (mikrofon + kamera), başlama düğmeleri |
| ☐ | SMOKE-04 | Bilinmeyen senaryo adresi 404 verir |
| ☐ | SMOKE-05 | Yazılı oturum: başlat → yazı kutusu, karakter paneli, süre |
| ☐ | SMOKE-06 | Sesli oturum: başlat → "dinliyor" durumu ve kamera önizlemesi |
| ☐ | SMOKE-07 | Demo karnesi (`/report/demo`) açılır |
| ☐ | SMOKE-08 | Kayıtlı bir oturumun karnesi açılır (SPIKES listesi) |
| ☐ | SMOKE-09 | Bilinmeyen karne adresi 404 verir |
| ☐ | SMOKE-10 | Eğitmen sayfası açılır: adım düzenleme ve Onayla düğmesi |
| ☐ | SMOKE-11 | Tema: varsayılan koyu (siyah zemin); düğme açığa çevirir (beyaz zemin); yenileyince kalır; tekrar koyu |
| ☐ | SMOKE-12 | Fontlar: metin "SF Pro Text", başlıklar "SF Pro Display" yığını |
| ☐ | SMOKE-13 | Cam yüzeyler: kartlarda backdrop blur var, animasyon sonrası filtre kalmıyor, arka plan katmanı görünür |
| ☐ | SMOKE-14 | Sayfa geçişi: yeni sayfada giriş animasyonu (`page-enter`) oynar |
| ☐ | SMOKE-15 | 1920×1080'de içerik iki yanda 300px boşluk bırakır (1320px genişlik) |
| ☐ | SMOKE-16 | Mobil (375px): ana sayfa, vaka ve karne yatay taşmıyor |
| ☐ | SMOKE-17 | API `/api/character`: karakter cevabı döner |
| ☐ | SMOKE-18 | API `/api/tts`: ses dosyası döner |
| ☐ | SMOKE-19 | API `/api/transcribe`: dosyasız 400, dosyayla kelimeler |
| ☐ | SMOKE-20 | API `/api/evaluate`: 6 adımlı SPIKES karnesi |
| ☐ | SMOKE-21 | API `/api/sessions`: kaydet, oku, listele, eğitmen onayı |
| ☐ | SMOKE-22 | API `/api/realtime-token`: mock modda kısa ömürlü anahtar |
| ☐ | SMOKE-23 | Her karakterin (Elif, Murat) 7 duygu görseli yüklenir |
| ☐ | SMOKE-24 | "Konuşmayı başlat" → tam ekran 3, 2, 1 geri sayımı; sayım bitmeden konuşma başlamaz |
| ☐ | SMOKE-25 | API `/api/sessions/<id>/transcript`: PDF ve Word döner; hatalı format 400, olmayan oturum 404 |

---

## E2E akışları — `tests/e2e/flows.spec.ts` ve `tests/e2e/integration.spec.ts`

Tek tek çalıştırmak için: `npx playwright test -g "E2E-08"`

| ✓ | ID | Akış |
|---|---|---|
| ☐ | E2E-1 | Yazılı mod: senaryo → vaka → yazılı mod → 4 mesaj → Bitir → karne ("ölçülmedi" etiketleri) |
| ☐ | E2E-2 | Gerçek kayıtlı sesle sesli prova — **atlanır**: `tests/fixtures/audio/zk-demo.wav` kaydedilip `E2E_AUDIO=1` verilince çalışır |
| ☐ | E2E-3 | Sahne yazılı: dolgu kelimeli cevap → karnede dolgu sayısı 3 |
| ☐ | E2E-4 | Canlı ses bağlantısı koparsa yazılı moda otomatik geçiş ve bildirim |
| ☐ | E2E-5 | Eğitmen: adım durumunu değiştir → Onayla → karnede "Eğitmen onaylı" rozeti |
| ☐ | E2E-6 | Sahne + kamera: izinler → kamera önizlemesi ve göz teması göstergesi |
| ☐ | E2E-7 | Kamera + mikrofon zorunlu (zk-kritik-baba ve sahne-tanit, 2 test): yalnız kamera yetmez, kamerasız devam yok |
| ☐ | E2E-08 | Zor Konuşma sesli prova: ana sayfa → vaka → Başla → 2 tur → Bitir → karne (ölçülmüş metrikler + göz teması) |
| ☐ | E2E-09 | Sahne sesli + kamera: soru sesli sorulur → 1 tur → Bitir → STAR karnesi, ton ve göz teması |
| ☐ | E2E-10 | Konuşma ortasında "Yazılı moda geç" → kamera kapanır → yazarak devam → karne |
| ☐ | E2E-11 | Tema seçimi bütün sayfalarda korunur ve sayfa ilk boyanırken uygulanır (yanıp sönme yok) |
| ☐ | E2E-12 | Karne → "Eğitmen onayı bekliyor" → Onayla → rozet; "Tekrar dene" → vaka sayfası |
| ☐ | E2E-13 | Kamera ve mikrofon reddedilir → uyarı, Başla kapalı; yazılı mod yine çalışır |
| ☐ | E2E-14 | Yalnız kamera reddedilir → mikrofon verilse de Başla kapalı, uyarı kamerayı söyler |
| ☐ | E2E-15 | Konuşma → Bitir → karnede "PDF" ve "Word" düğmeleri gerçek dosya indirir (doğru ad, geçerli dosya) |
| ☐ | E2E-16 | Bitir → süre anında durur, karakter susar; tam ekran 'Karnen hazırlanıyor' adımları (durduruldu → yazıya döküldü → değerlendiriliyor → kaydediliyor) → karne |

---

## Integration testleri — `tests/int/`

Tek tek çalıştırmak için: `npx vitest run --project int -t "INT-PIPE sahne-star"` (ya da test adının bir parçası)

| ✓ | Dosya / ID | Ne kontrol eder |
|---|---|---|
| ☐ | `pipeline.test.ts` · INT-PIPE zk-kritik-baba | 7 adım: karakter (3 tur, mood ±25) → ses → transkript → metrik (göz teması dahil) → SPIKES karnesi (kanıtlar diyalogdan) → kayıt ve geri okuma → eğitmen onayı |
| ☐ | `pipeline.test.ts` · INT-PIPE zk-ofkeli-ogul | Aynı 7 adım, öfkeli oğul senaryosu |
| ☐ | `pipeline.test.ts` · INT-PIPE sahne-tanit | Aynı 7 adım, Sahne (karakter hep sakin, SUNUM karnesi) |
| ☐ | `pipeline.test.ts` · INT-PIPE sahne-star | Aynı 7 adım, Sahne (STAR karnesi) |
| ☐ | `pipeline.test.ts` · INT-PIPE yazılı mod | Yazılı oturumda zamana dayalı metrikler ölçülmez; karne yine üretilir ve kaydedilir |
| ☐ | `transcript.test.ts` · INT-TRANSKRIPT | PDF açılır, Noto Sans tam gömülü (Türkçe harfler çizilir); Word'de metin birebir; 60 turluk konuşma çok sayfaya taşar; 400/404 |
| ☐ | `catalog.test.ts` · INT-CAT | Senaryo kataloğu tutarlı (id, çerçeve, mood); her karakterin her duygu görseli var; demo karnesi geçerli |
| ☐ | `character.test.ts` | `/api/character`: bozuk JSON yeniden deneme, zaman aşımı, rolden çıkma, mood sınırı, 400/404 |
| ☐ | `evaluate-sessions.test.ts` | `/api/evaluate` uydurma alıntıyı yakalar; `/api/sessions` path traversal ve geçersiz gövdeyi reddeder |
| ☐ | `tts-transcribe.test.ts` | TTS sağlayıcı yedekleme zinciri (Freya → ElevenLabs → OpenAI); transkript yedeği |
| ☐ | `security.test.ts` | Realtime anahtarı: asıl anahtar yanıta sızmaz |
| ☐ | `ws-proxy.test.ts` | Freya WS vekili: token URL'de değil başlıkta; bağlantı kopması iletilir |

Unit (19 dosya) ve contract testleri `tests/unit/` ve `tests/contract/` altında; `npm run test:unit` ve `npm run test:contract` ile çalışır.

---

## Bilerek yok sayılanlar

Smoke ve E2E testleri konsol hatası görürse başarısız olur. Yalnızca şu durum yok sayılır (`tests/e2e/helpers.ts`, gerekçesiyle):

- **Duygu klibi 404 (`/clips/*.mp3`)**: klip dosyaları depoda yok (`public/clips/LICENSES.md`); oynatıcı yoksa sessizce atlar.

Oturum başlatan her test `begin()` yardımcısını kullanır: düğmeye basar ve 3-2-1 geri sayımının bitmesini bekler.

Chrome'un sahte mikrofonu periyodik bip çalar; mock STT bunu bazen konuşma sayıp ek tur üretir. Sesli akış testleri bu yüzden "tam N" değil "en az N" tur bekler.
