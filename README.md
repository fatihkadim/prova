<div align="center">

# Prova

**Türkçe iletişim becerisi koçu.** Zor bir konuşmayı gerçek insanın karşısına çıkmadan önce yapay zekâ karakterle sesli prova edin, sonunda kanıta dayalı bir karne alın.

[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-blue.svg)](LICENSE)
![Next.js 15](https://img.shields.io/badge/Next.js-15-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Testler](https://img.shields.io/badge/testler-573%20birim%2Fentegrasyon%20%2B%20Playwright-brightgreen)

<img src="docs/screenshots/anasayfa.webp" alt="Prova ana sayfası: senaryo karakterlerinden oluşan çember" width="900">

</div>

---

## Neden Prova?

Hasta yakınına kötü haber vermek, öfkeli bir müşteriyi yatıştırmak, iş mülakatında kendini anlatmak… Bu konuşmalar çoğu zaman ilk ve tek denemede yapılır. Prova, aynı konuşmayı önceden **Türkçe ve sesli** olarak deneme imkânı verir:

- Karşınızdaki karakter duygularıyla tepki verir: endişelenir, ağlar, öfkelenir, sakinleşir.
- Konuşma bitince **kanıta dayalı bir karne** gelir. Her puanın yanında sizin söylediğiniz gerçek cümle ve zamanı durur; kanıtı olmayan adıma puan verilmez.
- Konuşma hızı, uzun duraklar, dolgu kelimeleri ("ııı", "şey"), söz kesme, jargon gibi ölçümler **kodla** hesaplanır. Dil modeli karakteri oynar ve değerlendirmeyi yazar, ama alıntılar transkriptle karşılaştırılarak doğrulanır.

> IZUVERSE 2026 hackathonu için geliştirildi.

## Ekran görüntüleri

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/vaka.webp" alt="Vaka sayfası"><br><sub><b>Vaka sayfası:</b> durum, rolünüz, karşınızdaki kişi (kadın/erkek seçilebilir) ve prova ayarları.</sub></td>
    <td width="50%"><img src="docs/screenshots/prova.webp" alt="Canlı prova ekranı"><br><sub><b>Canlı prova:</b> karakterin duygusu ve duygu çizgisi her turda güncellenir; transkript canlı akar.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/karne.webp" alt="Karne özeti"><br><sub><b>Karne:</b> önce kendinizi puanlarsınız, sonra karnenin puanıyla karşılaştırılır; özet ve bir dahaki provada denenecek cümle.</sub></td>
    <td><img src="docs/screenshots/karne-detay.webp" alt="Karne ayrıntıları"><br><sub><b>Ölçümler:</b> SPIKES adımları alıntılarıyla, duygu eğrisi, konuşma hızı, dolgu kelimeleri, Türkçe iletişim.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/senaryo-olustur.webp" alt="Kendi senaryonu oluştur"><br><sub><b>Kendi senaryonuz:</b> yaklaşan görüşmeyi anlatın, yapay zekâ karşınızdaki kişiyi yazsın.</sub></td>
    <td><img src="docs/screenshots/egitmen-inceleme.webp" alt="Eğitmen onayı"><br><sub><b>Eğitmen onayı:</b> eğitmen her adımın kararını düzeltip karneyi onaylar.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/anasayfa-acik.webp" alt="Açık tema"><br><sub><b>Açık tema:</b> krem kâğıt görünümü.</sub></td>
    <td align="center"><img src="docs/screenshots/mobil-vaka.webp" alt="Telefon görünümü" width="220"><br><sub><b>Telefonda</b> da tek sütun, taşmasız.</sub></td>
  </tr>
</table>

## Özellikler

### Üç prova modu, 10 hazır senaryo

| Mod | Ne prova edilir | Karne çerçevesi | Örnek senaryolar |
|---|---|---|---|
| **Zor Konuşma** | Kötü haber verme, öfkeli ya da üzgün kişiyi yatıştırma | SPIKES (6 adım) | Yoğun bakımdaki baba · Ertelenen ameliyat · Bayram sofrasında haber · Müşteriye gecikme haberi |
| **Mülakat ve Sunum** | Kendini tanıtma, STAR ile proje anlatma, CV'ye göre mülakat | STAR / sunum yapısı | Kendinizi tanıtın · Zorlandığınız bir proje · CV'nize göre mülakat |
| **Satış** | İhtiyaç keşfi, itiraz karşılama, kapanış, pazarlık | 5 satış adımı | Filo yönetim yazılımı · Telefonla ilk satış araması · Galericiyle araba pazarlığı |

Her senaryoda karakterin gizli bilgileri, sırayla soracağı soruları ve duygu tetikleyicileri vardır. Karşıdaki kişi kadın ya da erkek seçilebilir; her biri kendi sesi ve 7 duygu görseliyle gelir.

### Prova sırasında
- **Sesli ya da yazılı:** mikrofonla konuşun ya da yazın; ses giderse yazılı moda geçilir.
- **Doğal araya girme:** karakter konuşurken söze girebilirsiniz; bu "araya girme" olarak ölçülür.
- **Göndermeden önce onayla:** ses tanımanın yazdığı cümleyi karaktere gitmeden düzeltebilirsiniz.
- **Canlı koç (isteğe bağlı):** sıradaki adımı ve örnek bir cümleyi o anda önerir.
- **Göz teması (isteğe bağlı):** kamera açılırsa MediaPipe ile tarayıcıda ölçülür; görüntü cihazdan çıkmaz.

### Karne
- Çerçeve adımları (SPIKES / STAR / satış), her biri **kullanıcının kendi cümlesiyle** kanıtlanır.
- Konuşma hızı, uzun duraklar, dolgu kelimeleri, söz kesme, karakter ağladıktan sonra bekleme süresi, tıbbi jargon.
- **Türkçe iletişim:** plaza dili → Türkçe karşılığı, siz/sen tutarlılığı, nezaket kalıpları (selam, teşekkür, kapanış…).
- "Şöyle söyleyebilirdin" önerileri, PDF karne, transkripti PDF / Word / metin olarak indirme.
- **Antrenör:** geçmiş karnelerden kişisel çalışma planı.

### Eğitmen
- Eğitmen paneli: bütün provalar, onay bekleyenler üstte.
- Yapay zekânın her adım kararını düzeltip onaylama; eğitmen asistanı not taslağı hazırlar ama hiçbir şeyi onaysız değiştirmez.

### Telefon botu (deneysel)
Bir santral dahilisine WebRTC (JsSIP) ile bağlanıp telefon senaryolarını gerçek telefon görüşmesi olarak oynatır; "Beni ara" ile kullanıcıyı arayabilir. Bir SIP santral hesabı gerektirir.

## Nasıl çalışır

```mermaid
flowchart LR
  U[Kullanıcı<br/>ses / yazı] -->|canlı STT| T[Transkript]
  T --> C[Karakter<br/>LLM]
  C -->|cümle + duygu| V[TTS<br/>karakter sesi]
  V --> U
  T --> M[Metrikler<br/>kodla ölçülür]
  T --> E[Değerlendirici<br/>LLM]
  E --> K[Kanıt doğrulama<br/>alıntı ≥ %85 benzer]
  M --> R[Karne]
  K --> R
  R --> I[Eğitmen onayı]
```

- Bütün sağlayıcı çağrıları **sunucuda** yapılır; API anahtarları tarayıcıya gitmez.
- Sağlayıcılar bir arayüzün arkasındadır ve yedek zinciriyle çalışır: ana ses servisi düşerse aynı cinsiyette yedek ses devreye girer.
- Her sağlayıcının bir `mock` uygulaması vardır; uygulama ve testler anahtarsız çalışabilir.

| Katman | Kullanılan |
|---|---|
| Uygulama | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Dil modeli | OpenAI · Anthropic · Gemini (`LLM_PROVIDER`) |
| Ses → metin | OpenAI Realtime (canlı), whisper-1 (kelime zaman damgalı), Gemini Live (yedek) |
| Metin → ses | ElevenLabs · OpenAI TTS · Freya (`TTS_PROVIDER`) |
| Görüntü | MediaPipe Face Landmarker (tarayıcıda) |
| Veri | Node'un yerleşik `node:sqlite` modülü, AES-256-GCM ile şifreli |
| Test | Vitest (birim, sözleşme, entegrasyon, değerlendirici), Playwright (uçtan uca, mobil) |

## Hızlı başlangıç

Gerekenler: **Node.js 22.13+** (bayraksız `node:sqlite` için) ve npm.

### Anahtarsız deneme (önerilen ilk adım)

Hiçbir dış servise istek gitmez. Karakter ve değerlendirici sahte cevaplar verir, ama arayüzün tamamı gezilebilir:

```powershell
git clone https://github.com/fatihkadim/prova.git
cd prova
npm install
npm run dev:mock
```

Ardından <http://localhost:3000> adresini açın. Hazır bir örnek karne için **Kayıtlı demo karnesi** düğmesine basın.

### Gerçek sağlayıcılarla

```powershell
copy .env.example .env      # macOS/Linux: cp .env.example .env
npm run data-key            # karne şifreleme anahtarını üretip .env'e yazar (ekrana basmaz)
npm run dev
```

`.env` içinde en az şunları doldurun:

| Değişken | Ne için |
|---|---|
| `OPENAI_API_KEY` | Karakter, değerlendirici, canlı ve konuşma sonu ses tanıma (varsayılan sağlayıcı) |
| `TTS_PROVIDER` + ilgili anahtar | Karakter sesi: `elevenlabs` (`ELEVENLABS_API_KEY`), `openai` ya da `freya` |
| `INSTRUCTOR_PASSWORD` | Eğitmen girişi. Boşsa geliştirmede şifresiz, üretimde kapalıdır |

Diğer bütün ayarlar açıklamalarıyla birlikte [.env.example](.env.example) dosyasında.

Geliştirme sunucusu (`npm run dev`, `npm run dev:mock`) varsayılan olarak yalnızca bu bilgisayardan açılır (`127.0.0.1`). Telefondan denemek için ağa bilerek açın: `npm run dev -- -H 0.0.0.0`.

### Yayına alma

> [!WARNING]
> İnternete açık bir sunucuda **yalnızca** `npm run build` ve ardından `npm start` kullanın; `npm run dev` ya da `npm run dev:mock` kullanmayın. Geliştirme modunda eğitmen girişi şifresizdir, `dev:mock` ise herkesin bildiği sabit bir şifreleme anahtarı kullanır.

Yayında ayrıca:
- `DATA_ENCRYPTION_KEY` (`npm run data-key`) ve güçlü bir `INSTRUCTOR_PASSWORD` tanımlayın. Şifreyi değiştirmek, daha önce açılmış bütün eğitmen oturumlarını kapatır.
- Uygulamayı HTTPS arkasında çalıştırın; vekil sunucu (nginx, Caddy vb.) `X-Forwarded-For` başlığını kendisi yazmalıdır.
- Kullanım sınırları bellekte tutulur; tek sunucu için tasarlanmıştır.
- `server/ws-proxy.ts` (Freya canlı ses tanıma) yalnızca `127.0.0.1`'i dinler; internete açmayın.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu (rotaları önceden derler) |
| `npm run dev:mock` | Anahtarsız geliştirme: bütün sağlayıcılar mock, ayrı veritabanı |
| `npm run dev:all` | Next + Freya canlı ses tanıma için WS proxy |
| `npm run build` / `npm start` | Üretim derlemesi ve sunucusu |
| `npm run check` | typecheck + lint + birim/sözleşme/entegrasyon testleri (her commit öncesi) |
| `npm run test:e2e` | Playwright uçtan uca testler (Chrome yüklüyse `PW_CHANNEL=chrome`) |
| `npm run test:eval` | Değerlendirici ve karakter testleri (altın transkriptler) |
| `npm run test:live` | Gerçek API duman testleri (anahtar ister, ücretli) |
| `npm run bench` | Sağlayıcı ölçümleri: gecikme, doğruluk, maliyet → [docs/bench-results.md](docs/bench-results.md) |

## Proje yapısı

```
app/            Sayfalar ve API uçları (character, tts, transcribe, evaluate, sessions, …)
components/     Arayüz bileşenleri (SessionRunner: dinle → karakter → ses → bitir → karne)
lib/
  metrics/      Saf fonksiyonlarla ölçümler (hız, duraklar, dolgu, araya girme, nezaket…)
  evidence.ts   Alıntı doğrulama
  llm/ stt/ tts/  Sağlayıcı arayüzleri ve mock uygulamaları
  prompts/      Karakter, değerlendirici ve ajan talimatları
  scenarios/    Hazır senaryolar (JSON)
  privacy/      Rıza, şifreleme, kişisel veri maskeleme
server/         Freya WS proxy
tests/          unit · contract · int · eval · e2e
```

## Gizlilik ve güvenlik (KVKK)

| Önlem | Nerede |
|---|---|
| Yerel veritabanı: tek dosya SQLite, bulut yok | `lib/db.ts` |
| Karne içeriği AES-256-GCM ile şifreli; açık sütunlarda yalnızca liste özeti | `lib/storage.ts`, `lib/privacy/crypto.ts` |
| Aydınlatma metni + iki ayrı açık rıza (işleme/saklama, yurt dışı aktarım); rızasız prova başlamaz | `/onay`, `app/api/consent` |
| Karneyi yalnızca yapan cihaz ve eğitmen görür (cihaz çerezi httpOnly, veritabanında yalnızca SHA-256 özeti) | `lib/privacy/consent.ts` |
| Saklama süresi `RETENTION_DAYS` (varsayılan 90) dolunca kayıt silinir; `secure_delete` açık | `purgeExpired` |
| Tek karneyi ya da rızayı geri çekip bütün kayıtları silme | Karne sayfası, Karnelerim |
| Erişim kaydı: kim, hangi karneyi, ne zaman görüntüledi/indirdi/onayladı | `access_log` tablosu |
| TC kimlik, telefon, e-posta, IBAN dil modeline gitmeden ve kaydedilmeden maskelenir | `lib/privacy/mask.ts` |
| Eğitmen yetkisi sunucunun imzaladığı httpOnly çerezle; şifre sabit sürede karşılaştırılır | `lib/role-auth.ts` |
| Ham ses kaydı sunucuya yazılmaz; kamera görüntüsü tarayıcıdan çıkmaz | — |

`DATA_ENCRYPTION_KEY` kaybolursa kayıtlar açılamaz; `.env` dosyasının güvenli bir yedeğini alın. Bütün senaryolar ve karakterler kurgusaldır; gerçek hasta verisi kullanılmaz. Bu bir eğitim aracıdır, son değerlendirme eğitmene aittir.

Bir güvenlik açığı bulursanız lütfen herkese açık issue yerine GitHub'ın **Security → Report a vulnerability** bölümünden bildirin.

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
- Kullanılan sağlayıcıların (OpenAI, ElevenLabs, Freya, Google) kullanım koşulları ayrıca geçerlidir.
