<div align="center">

# Prova

**Türkçe iletişim becerisi koçu**

Zor bir konuşmayı gerçek insanın karşısına çıkmadan önce yapay zekâ karakterle sesli olarak prova edin;<br>
sonunda her puanı kendi cümlenizle kanıtlanan bir karne alın.

**Türkçe** · [English](README.en.md)

[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-blue.svg)](LICENSE)
![Next.js 15](https://img.shields.io/badge/Next.js-15-black)
![React 19](https://img.shields.io/badge/React-19-149eca)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Node 22.13+](https://img.shields.io/badge/Node-22.13%2B-417e38)
![Testler](https://img.shields.io/badge/testler-573%20birim%2Fentegrasyon%20%2B%20Playwright-brightgreen)

<img src="docs/screenshots/anasayfa.webp" alt="Prova ana sayfası: senaryo karakterlerinden oluşan çember" width="900">

</div>

---

## İçindekiler

- [Prova nedir?](#prova-nedir)
- [Ekran görüntüleri](#ekran-görüntüleri)
- [Özellikler](#özellikler)
- [Nasıl çalışır?](#nasıl-çalışır)
- [Hızlı başlangıç](#hızlı-başlangıç)
- [Yapılandırma](#yapılandırma)
- [Komutlar](#komutlar)
- [Testler](#testler)
- [Proje yapısı](#proje-yapısı)
- [Gizlilik ve güvenlik (KVKK)](#gizlilik-ve-güvenlik-kvkk)
- [Yayına alma](#yayına-alma)
- [Sorun giderme](#sorun-giderme)
- [Katkı](#katkı) · [Ekip](#ekip) · [Lisans](#lisans)

## Prova nedir?

Hasta yakınına kötü haber vermek, öfkeli bir müşteriyi yatıştırmak, iş mülakatında kendini anlatmak… Bu konuşmalar çoğu zaman ilk ve tek denemede yapılır. Prova aynı konuşmayı önceden **Türkçe ve sesli** olarak deneme imkânı verir.

1. **Bir senaryo seçin** ya da yaklaşan görüşmenizi anlatıp yapay zekânın yazmasını isteyin.
2. **Konuşun.** Karşınızdaki karakter duygularıyla tepki verir: endişelenir, ağlar, öfkelenir, sakinleşir. Sözünü keserseniz bunu fark eder.
3. **Karnenizi alın.** Her adımın yanında sizin söylediğiniz gerçek cümle ve zamanı durur; kanıtı olmayan adıma puan verilmez. Konuşma hızı, duraklar, dolgu kelimeleri ve söz kesme gibi ölçümleri dil modeli değil **kod** hesaplar.
4. **Eğitmen onaylar.** Son söz her zaman eğitmendedir.

Kimler için: tıp ve hemşirelik öğrencileri, müşteri temsilcileri, satış ekipleri, iş arayanlar ve zor bir konuşmaya hazırlanan herkes.

> IZUVERSE 2026 hackathonu için geliştirildi.

## Ekran görüntüleri

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/vaka.webp" alt="Vaka sayfası"><br><sub><b>Vaka sayfası:</b> durum, rolünüz, karşınızdaki kişi (kadın ya da erkek seçilebilir) ve prova ayarları.</sub></td>
    <td width="50%"><img src="docs/screenshots/prova.webp" alt="Canlı prova ekranı"><br><sub><b>Canlı prova:</b> karakterin duygusu ve duygu çizgisi her turda güncellenir, transkript canlı akar.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/karne.webp" alt="Karne özeti"><br><sub><b>Karne:</b> önce kendinizi puanlarsınız, sonra karnenin puanıyla karşılaştırılır. Özet ve bir dahaki provada denenecek cümle.</sub></td>
    <td><img src="docs/screenshots/karne-detay.webp" alt="Karne ayrıntıları"><br><sub><b>Ölçümler:</b> alıntılarıyla SPIKES adımları, duygu eğrisi, konuşma hızı, dolgu kelimeleri, Türkçe iletişim.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/senaryo-olustur.webp" alt="Kendi senaryonu oluştur"><br><sub><b>Kendi senaryonuz:</b> yaklaşan görüşmeyi anlatın, yapay zekâ karşınızdaki kişiyi yazsın.</sub></td>
    <td><img src="docs/screenshots/antrenor.webp" alt="Kişisel antrenör"><br><sub><b>Antrenör:</b> geçmiş karnelerinizden kişisel çalışma planı.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/egitmen-inceleme.webp" alt="Eğitmen onayı"><br><sub><b>Eğitmen onayı:</b> eğitmen her adımın kararını düzeltip karneyi onaylar.</sub></td>
    <td><img src="docs/screenshots/anasayfa-koyu.webp" alt="Koyu tema"><br><sub><b>Koyu tema</b> da var; tercih tarayıcıda hatırlanır.</sub></td>
  </tr>
</table>

<p align="center"><img src="docs/screenshots/mobil-vaka.webp" alt="Telefon görünümü" width="260"><br><sub>Telefonda tek sütun, yatay kaydırma yok.</sub></p>

## Özellikler

### Üç prova modu, 10 hazır senaryo

| Mod | Ne prova edilir | Karne çerçevesi |
|---|---|---|
| **Zor Konuşma** | Kötü haber verme, öfkeli ya da üzgün birini yatıştırma | SPIKES (6 adım) |
| **Mülakat ve Sunum** | Kendini tanıtma, STAR ile proje anlatma, CV'ye göre mülakat | STAR / sunum yapısı |
| **Satış** | İhtiyaç keşfi, itiraz karşılama, kapanış, pazarlık | 5 satış adımı |

| Senaryo | Mod | Süre |
|---|---|---|
| Yoğun bakımdaki baba | Zor Konuşma | 10 dk |
| Ertelenen ameliyat | Zor Konuşma | 8 dk |
| Bayram sofrasında haber | Zor Konuşma | 8 dk |
| Müşteriye gecikme haberi (telefon) | Zor Konuşma | 6 dk |
| Kendinizi tanıtın | Mülakat ve Sunum | 10 dk |
| Zorlandığınız bir proje | Mülakat ve Sunum | 8 dk |
| CV'nize göre mülakat | Mülakat ve Sunum | 12 dk |
| Filo yönetim yazılımı (B2B) | Satış | 10 dk |
| Telefonla ilk satış araması | Satış | 6 dk |
| Galericiyle araba pazarlığı | Satış | 8 dk |

Her senaryoda karakterin gizli bilgileri, sırayla soracağı soruları ve duygu tetikleyicileri vardır. Karşıdaki kişi kadın ya da erkek seçilebilir; her biri kendi sesiyle ve 7 duygu görseliyle gelir (sakin, endişeli, üzgün, ağlıyor, öfkeli, şokta, rahatlamış).

### Prova sırasında
- **Sesli ya da yazılı:** mikrofonla konuşun ya da yazın. Ses servisi giderse yazılı moda geçilir.
- **Doğal araya girme:** karakter konuşurken söze girebilirsiniz; bu "araya girme" olarak ölçülür.
- **Göndermeden önce onayla:** ses tanımanın yazdığı cümleyi karaktere gitmeden düzeltebilirsiniz. Yanlış anlaşılan bir cümleyi sonradan da düzeltebilirsiniz; karnede ilk hali de görünür.
- **Canlı koç (isteğe bağlı):** sıradaki adımı ve örnek bir cümleyi o anda önerir.
- **Göz teması (isteğe bağlı):** kamera açılırsa MediaPipe ile tarayıcıda ölçülür; görüntü cihazdan çıkmaz.

### Karne
Çerçeve adımları (SPIKES / STAR / satış) **kullanıcının kendi cümlesiyle** kanıtlanır. Bunun yanında kodla ölçülenler:

| Ölçüm | Ne anlatır |
|---|---|
| Konuşma hızı | Kelime/dakika; zor konuşmada 90–130, sunum ve satışta 110–150 hedeflenir |
| Uzun duraklar | 2 saniyeyi aşan sessizlikler |
| Dolgu kelimeleri | "ııı", "şey", "yani"… dakika başına sayı ve zaman çizelgesi |
| Araya girme | Karakter konuşurken söze girme sayısı |
| Sessizlik toleransı | Karakter ağladıktan, üzüldükten ya da şok olduktan sonra ne kadar beklendiği |
| Tıbbi jargon | Hasta yakınına söylenen teknik terimler |
| Tek düzelik | Ses perdesinin çeşitliliği |
| Göz teması | Kamera açıksa ekrana bakma oranı |
| Türkçe iletişim | Plaza dili → Türkçe karşılığı, siz/sen tutarlılığı, Hanım/Bey hitabı, nezaket kalıpları |

Karne ayrıca "Şöyle söyleyebilirdin" önerileri sunar. PDF olarak indirilebilir; transkript PDF, Word ya da düz metin olarak alınabilir.

### Kendi senaryonuz
Yaklaşan görüşmeyi birkaç cümleyle anlatın; yapay zekâ karşınızdaki kişiyi, kaygılarını ve soracağı soruları yazar. Altı tür desteklenir: sağlıkta, iş hayatında ve günlük hayatta zor konuşma, satış, ikna ve pazarlık, iş mülakatı. Senaryo yalnızca onu oluşturan cihazda görünür.

### Antrenör
Geçmiş karnelerinizden güçlü ve zayıf yönlerinizi çıkarır, bir sonraki provada neye odaklanacağınızı ve hangi senaryoyu deneyeceğinizi önerir. Dil modeline yalnızca toplu sayılar gider; konuşma metinleri gönderilmez.

### Eğitmen
- Bütün provaları görür; onay bekleyenler üstte listelenir.
- Yapay zekânın her adım kararını düzeltip karneyi onaylar.
- Kendi senaryolarını üretir; simüle bir öğrenciyle deneme konuşması yaptırıp onayladıktan sonra yayınlar.

### Telefon botu (deneysel)
Bir santral dahilisine WebRTC (JsSIP) ile bağlanıp telefon senaryolarını gerçek bir telefon görüşmesi olarak oynatır; "Beni ara" ile kullanıcıyı arayabilir. Bir SIP santral hesabı gerektirir.

## Nasıl çalışır?

```mermaid
flowchart LR
  U[Kullanıcı<br/>ses / yazı] -->|canlı ses tanıma| T[Transkript]
  T --> D[Yönetmen ajanı]
  D --> C[Karakter<br/>dil modeli]
  T --> C
  C -->|cümle + duygu| V[Metin → ses<br/>karakter sesi]
  V --> U
  T --> M[Metrikler<br/>kodla ölçülür]
  T --> E[Değerlendirici<br/>dil modeli]
  E --> K[Kanıt doğrulama<br/>kod + denetçi ajan]
  M --> R[Karne]
  K --> R
  R --> I[Eğitmen onayı]
```

**Kanıt doğrulama:** Değerlendirici bir adıma "yapıldı" derse alıntısını vermek zorundadır. Alıntı, kullanıcının satırlarından biriyle en az %85 benzerlikle eşleşmezse adım puansız kalır. Ardından bağımsız bir denetçi ajan abartılı ya da bağlamından koparılmış kararları işaretler.

**Yapay zekâ ajanları.** Hepsi isteğe bağlıdır ve `.env` ile kapatılabilir. Bir ajan başarısız olursa ana akış ajansız devam eder.

| Ajan | Görevi |
|---|---|
| Yönetmen | Konuşmanın dramatik akışını yönetir; karakter konuşurken arka planda çalışır, gecikme eklemez |
| Kanıt denetçisi | Karneyi transkriptle karşılaştırır |
| Canlı koç | Prova sırasında kısa ipuçları verir; çoğu turda susmayı seçer |
| Antrenör | Karnelerden kişisel çalışma planı çıkarır |
| Senaryo üretici | Anlatılan durumdan şemaya uygun senaryo yazar |
| Eğitmen asistanı | Onay sırasında not taslağı ve öneri hazırlar; hiçbir şeyi kendisi kaydetmez |

**Mimari ilkeler**
- Bütün sağlayıcı çağrıları **sunucuda** yapılır; API anahtarları tarayıcıya gitmez. Canlı ses tanıma için tarayıcı yalnızca kısa ömürlü bir token alır.
- Sağlayıcılar ortak bir arayüzün arkasındadır ve yedek zinciriyle çalışır. Ana ses servisi düşerse aynı cinsiyette yedek ses devreye girer.
- Her sağlayıcının bir `mock` uygulaması vardır; uygulama ve testler anahtarsız çalışabilir.

| Katman | Kullanılan |
|---|---|
| Uygulama | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Dil modeli | OpenAI · Anthropic · Gemini (`LLM_PROVIDER`) |
| Ses → metin | OpenAI Realtime (canlı), whisper-1 (kelime zaman damgalı), Gemini Live, Freya |
| Metin → ses | ElevenLabs · OpenAI TTS · Freya (`TTS_PROVIDER`) |
| Görüntü | MediaPipe Face Landmarker (tarayıcıda) |
| Veri | Node'un yerleşik `node:sqlite` modülü; içerik AES-256-GCM ile şifreli |
| Doğrulama | zod (bütün API girdileri ve dil modeli çıktıları) |
| Test | Vitest, MSW, Playwright |

## Hızlı başlangıç

**Gerekenler:** Node.js **22.13 ya da üstü** (bayraksız `node:sqlite` için) ve npm. Sesli prova için Chrome ya da Edge önerilir.

### 1. Anahtarsız deneme (önerilen ilk adım)

Hiçbir dış servise istek gitmez. Karakter ve değerlendirici sahte cevaplar verir, ama arayüzün tamamı gezilebilir:

```bash
git clone https://github.com/fatihkadim/prova.git
cd prova
npm install
npm run dev:mock
```

<http://localhost:3000> adresini açın. Hazır bir örnek karne için üst menüdeki **Kayıtlı demo karnesi** düğmesine basın.

### 2. Gerçek sağlayıcılarla

```bash
cp .env.example .env        # Windows: copy .env.example .env
npm run data-key            # karne şifreleme anahtarını üretip .env'e yazar (ekrana basmaz)
```

`.env` içinde en az şunları doldurun:

| Değişken | Ne için |
|---|---|
| `OPENAI_API_KEY` | Karakter, değerlendirici, canlı ve konuşma sonu ses tanıma (varsayılan sağlayıcı) |
| `TTS_PROVIDER` + ilgili anahtar | Karakter sesi: `elevenlabs` (`ELEVENLABS_API_KEY`), `openai` ya da `freya` (`FREYA_API_KEY`) |
| `INSTRUCTOR_PASSWORD` | Eğitmen girişi şifresi |

```bash
npm run dev
```

Geliştirme sunucusu yalnızca bu bilgisayardan açılır (`127.0.0.1`). Telefondan denemek için ağa bilerek açın: `npm run dev -- -H 0.0.0.0`. Tarayıcılar mikrofonu yalnızca `localhost` ya da HTTPS üzerinde verir.

## Yapılandırma

Bütün değişkenler açıklamalarıyla birlikte [.env.example](.env.example) dosyasında. Öne çıkanlar:

| Grup | Değişkenler | Not |
|---|---|---|
| Dil modeli | `LLM_PROVIDER`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `CHARACTER_MODEL`, `EVALUATOR_MODEL` | Karakter için hızlı, değerlendirici için güçlü bir model önerilir |
| Ses tanıma | `LIVE_STT_PROVIDER`, `POSTCALL_STT_PROVIDER`, `GEMINI_API_KEY` | Canlı: `openai-realtime` · `gemini-live` · `freya-ws` · `mock` |
| Ses | `TTS_PROVIDER`, `ELEVENLABS_*`, `OPENAI_TTS_*`, `FREYA_*` | Karakter başına ses: `ELEVENLABS_VOICE_<AD>` |
| Veri | `DATA_ENCRYPTION_KEY`, `DB_PATH`, `RETENTION_DAYS` | Anahtar kaybolursa kayıtlar açılamaz |
| Erişim | `INSTRUCTOR_PASSWORD` | Değiştirmek bütün eğitmen oturumlarını kapatır |
| Ajanlar | `AGENT_DIRECTOR`, `AGENT_VERIFIER`, `AGENT_COACH`, `AGENT_TRAINER`, `AGENT_SCENARIO`, `AGENT_ASSISTANT` | `0` yazılırsa kapanır |
| Hukuki metinler | `LEGAL_*` | `/kvkk`, `/gizlilik`, `/cerezler` sayfalarını doldurur; yayından önce zorunlu |
| Telefon botu | `SANTRAL_*` | Yalnızca telefon botu için |
| Demo | `DEMO_REPLAY` | `1` → `/report/demo` hazır karnesi |

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu (açılışta rotaları önceden derler) |
| `npm run dev:mock` | Anahtarsız geliştirme: bütün sağlayıcılar mock, ayrı veritabanı |
| `npm run dev:all` | Next + Freya canlı ses tanıma için WS proxy |
| `npm run build` / `npm start` | Üretim derlemesi ve sunucusu |
| `npm run check` | typecheck + lint + birim/sözleşme/entegrasyon testleri (her commit öncesi) |
| `npm run test:e2e` / `test:smoke` | Playwright uçtan uca ve duman testleri (Chrome yüklüyse `PW_CHANNEL=chrome`) |
| `npm run test:eval` | Değerlendirici ve karakter testleri (altın transkriptler) |
| `npm run test:live` | Gerçek API duman testleri (anahtar ister, ücretli) |
| `npm run test:coverage` | Kapsama raporu |
| `npm run bench` | Sağlayıcı ölçümleri: gecikme, doğruluk, maliyet → [docs/bench-results.md](docs/bench-results.md) |
| `npm run data-key` | Şifreleme anahtarı üretir ve `.env`'e yazar |
| `npm run db:migrate` | Eski `data/sessions/*.json` kayıtlarını şifreli veritabanına aktarır |
| `npm run gen:demo` | `data/demo/demo.json` demo oturumunu yeniden üretir |

## Testler

| Katman | Ne sınar | Nerede |
|---|---|---|
| Birim | Metrikler, kanıt doğrulama, maskeleme, şemalar | `tests/unit` |
| Sözleşme | Sağlayıcı cevap biçimleri (kayıtlı örneklerle) | `tests/contract` |
| Entegrasyon | API uçları, rıza ve yetki, kullanım sınırları, şifreleme (MSW ile, internetsiz) | `tests/int` |
| Değerlendirici | Altın transkriptlerle karne kararları | `tests/eval` |
| Uçtan uca | Tarayıcıda tam akışlar, mobil görünüm | `tests/e2e` |
| Canlı | Gerçek sağlayıcılarla duman testi | `tests/live` |

## Proje yapısı

```
app/               Sayfalar ve API uçları (character, tts, transcribe, evaluate, sessions, …)
components/        Arayüz bileşenleri (SessionRunner: dinle → karakter → ses → bitir → karne)
lib/
  agents/          Yönetmen, kanıt denetçisi, koç, antrenör, senaryo üretici, eğitmen asistanı
  metrics/         Saf fonksiyonlarla ölçümler ve sözlükler
  evidence.ts      Alıntı doğrulama
  llm/ stt/ tts/   Sağlayıcı arayüzleri ve mock uygulamaları
  prompts/         Karakter, değerlendirici ve ajan talimatları
  scenarios/       Hazır senaryolar (JSON) ve şema
  privacy/         Rıza, şifreleme, kişisel veri maskeleme
  phone/           Telefon botu (SIP/WebRTC)
server/            Freya WS proxy
scripts/           Geliştirme, ölçüm ve bakım betikleri
public/            Karakter görselleri, duygu klipleri, ses işleyici
tests/             unit · contract · int · eval · e2e · live
```

## Gizlilik ve güvenlik (KVKK)

| Önlem | Nerede |
|---|---|
| Yerel veritabanı: tek dosya SQLite, bulut yok | `lib/db.ts` |
| Karne içeriği AES-256-GCM ile şifreli; açık sütunlarda yalnızca liste özeti | `lib/storage.ts`, `lib/privacy/crypto.ts` |
| Aydınlatma metni + iki ayrı açık rıza (işleme/saklama, yurt dışı aktarım); rızasız prova başlamaz | `/onay`, `app/api/consent` |
| Karneyi yalnızca yapan cihaz ve eğitmen görür (cihaz çerezi httpOnly, veritabanında yalnızca SHA-256 özeti) | `lib/privacy/consent.ts` |
| Saklama süresi (`RETENTION_DAYS`, varsayılan 90 gün) dolunca kayıt silinir; `secure_delete` açık | `purgeExpired` |
| Tek karneyi ya da rızayı geri çekip bütün kayıtları silme | Karne sayfası, Karnelerim |
| Erişim kaydı: kim, hangi karneyi, ne zaman görüntüledi, indirdi, onayladı | `access_log` tablosu |
| TC kimlik, telefon, e-posta, IBAN dil modeline gitmeden ve kaydedilmeden maskelenir | `lib/privacy/mask.ts` |
| Karneler sunucunun imzasıyla kaydedilir; sahte değerlendirme gönderilemez | `app/api/evaluate`, `app/api/sessions` |
| Eğitmen yetkisi imzalı httpOnly çerezle; şifre sabit sürede karşılaştırılır, yanlış denemeler sınırlıdır | `lib/role-auth.ts`, `app/api/role` |
| Ücretli uçlarda rıza şartı, cihaz başına ve toplam kullanım sınırı, gövde boyutu sınırı | `lib/guard.ts` |
| Ham ses kaydı sunucuya yazılmaz; kamera görüntüsü tarayıcıdan çıkmaz | — |

Bütün senaryolar ve karakterler kurgusaldır; karakter portreleri yapay zekâyla üretilmiştir. Gerçek hasta verisi kullanılmaz. Prova bir eğitim aracıdır; son değerlendirme eğitmene aittir.

**Güvenlik açığı bildirimi:** Lütfen herkese açık issue yerine GitHub'ın **Security → Report a vulnerability** bölümünü kullanın.

## Yayına alma

> [!WARNING]
> İnternete açık bir sunucuda **yalnızca** `npm run build` ve ardından `npm start` kullanın; `npm run dev` ya da `npm run dev:mock` kullanmayın. Geliştirme modunda eğitmen girişi şifresizdir, `dev:mock` ise herkesin bildiği sabit bir şifreleme anahtarı kullanır.

- `DATA_ENCRYPTION_KEY` (`npm run data-key`) ve güçlü bir `INSTRUCTOR_PASSWORD` tanımlayın. Şifreyi değiştirmek, daha önce açılmış bütün eğitmen oturumlarını kapatır.
- `LEGAL_*` alanlarını doldurun; boş alanlar hukuki sayfalarda sarı yer tutucu olarak görünür. Ayrıntı: [docs/kvkk-uyum-kontrol-listesi.md](docs/kvkk-uyum-kontrol-listesi.md).
- Uygulamayı HTTPS arkasında çalıştırın. Önündeki vekil sunucu (nginx, Caddy vb.) `X-Forwarded-For` başlığını kendisi yazmalıdır.
- Kullanım sınırları bellekte tutulur; tek sunucu için tasarlanmıştır.
- `data/` klasörünü yedekleyin ve `.env` dosyasını güvenli bir yerde saklayın.
- `server/ws-proxy.ts` (Freya canlı ses tanıma) yalnızca `127.0.0.1`'i dinler; internete açmayın.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| `node:sqlite` bulunamadı / başlangıçta hata | Node 22.13 ya da üstünü kurun (`node -v`) |
| "DATA_ENCRYPTION_KEY tanımlı değil" | `npm run data-key` çalıştırıp sunucuyu yeniden başlatın |
| Mikrofon izni çıkmıyor | Sayfayı `localhost` ya da HTTPS üzerinden açın; tarayıcının site izinlerine bakın |
| "Eğitmen girişi kapalı" | Üretimde `INSTRUCTOR_PASSWORD` tanımlı olmalı |
| Karakter sesi yok | `TTS_PROVIDER` ve ilgili anahtarı kontrol edin; sunucu günlüğü düşen sağlayıcıyı yazar |
| Telefondan açılmıyor | Geliştirme sunucusu yalnızca yerelde dinler: `npm run dev -- -H 0.0.0.0` |

## Katkı

1. Ayrı bir dalda çalışın.
2. Commit öncesi `npm run check` yeşil olmalı.
3. API anahtarı, `.env`, gerçek kişi verisi ve ses kayıtları repoya girmez.
4. Pull request açıp kısa bir açıklama yazın.

## Ekip

[fatihkadim](https://github.com/fatihkadim) · [Goktugelbir](https://github.com/Goktugelbir) · [GeneralBuSa](https://github.com/GeneralBuSa)

## Lisans

Kod [MIT lisansı](LICENSE) ile açıktır.

- Karakter portreleri OpenAI `gpt-image` ile üretilmiş sentetik görsellerdir, gerçek kişilere ait değildir: [public/characters/KAYNAK.md](public/characters/KAYNAK.md).
- Duygu kliplerinin üretimi: [public/clips/LICENSES.md](public/clips/LICENSES.md).
- Noto Sans fontları SIL Open Font License ile gelir: [assets/fonts/OFL.txt](assets/fonts/OFL.txt).
- Kullanılan sağlayıcıların (OpenAI, Anthropic, Google, ElevenLabs, Freya) kullanım koşulları ayrıca geçerlidir.
