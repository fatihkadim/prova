# Prova — Türkçe İletişim Becerisi Koçu

IZUVERSE Hackathon projesi. Kullanıcı sesli ya da yazılı olarak bir karakterle zor bir konuşma yapar (Zor Konuşma: SPIKES; Sahne: sunum/STAR), sonunda **kanıta dayalı bir karne** alır. Metrikler (konuşma hızı, uzun duraklar, dolgu kelimeleri, söz kesme, sessizlik toleransı, jargon, tek düzelik) **kodla** hesaplanır; LLM yalnızca karakteri oynar ve değerlendirmeyi yazar, alıntılar kullanıcının gerçek cümleleriyle doğrulanır.

Tam şartname: [docs/proje.md](docs/proje.md). Hackathon öncesi durum: [docs/hazirlik-durumu.md](docs/hazirlik-durumu.md).

## Ekran görüntüleri

| Senaryo seçimi | Canlı konuşma |
|---|---|
| ![Senaryo seçimi](docs/images/01-senaryo-secimi.png) | ![Canlı konuşma](docs/images/03-canli-konusma.png) |
| **Karne** | **Eğitmen onayı** |
| ![Karne](docs/images/04-karne.png) | ![Eğitmen onayı](docs/images/06-egitmen-onayi.png) |

Diğerleri: [vaka özeti](docs/images/02-vaka-ozeti.png), [sahne modu](docs/images/05-sahne-modu.png), [oturum akışı](docs/images/07-oturum-akisi.png), [mimari](docs/images/08-mimari.png).

## Kurulum

```powershell
npm install
copy .env.example .env   # anahtarları doldurun — .env repoya GİRMEZ
npm run data-key         # karne şifreleme anahtarını üretip .env'e yazar (ekrana basmaz)
npm run dev              # http://localhost:3000
```

Freya canlı STT kullanılacaksa WS proxy de çalışmalı (Freya anahtarı tarayıcıya hiç gitmez):

```powershell
npm run dev:all          # next dev + server/ws-proxy.ts
```

## Anahtarsız çalışma (mock mod)

`.env` içinde şunlar ayarlanırsa hiçbir dış servise istek gitmez; demo ve testler bununla çalışır:

```
LLM_PROVIDER=mock
TTS_PROVIDER=mock
LIVE_STT_PROVIDER=mock
POSTCALL_STT_PROVIDER=mock
```

`DEMO_REPLAY=1` → `/report/demo` hazır demo karnesini (`data/demo/demo.json`) gösterir.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run check` | typecheck + lint + unit/contract/int testleri (her commit öncesi) |
| `npm run test:coverage` | kapsama raporu |
| `npm run test:e2e` | Playwright uçtan uca (Chrome yüklüyse `PW_CHANNEL=chrome`) |
| `npm run test:eval` | değerlendirici/karakter testleri (altın transkriptler) |
| `npm run test:live` | gerçek API duman testleri (anahtar ister, ücretli) |
| `npm run bench` / `bench:tts` / `bench:stt` / `bench:live` / `bench:roundtrip` / `bench:cost` | sağlayıcı ölçümleri → `docs/bench-results.md` |
| `npm run convert:audio` | `tests/fixtures/audio/iphone/` içindeki telefon kayıtlarını (.m4a vb.) adlarını düzelterek 16 kHz mono WAV'a çevirir (ffmpeg ister: `winget install Gyan.FFmpeg`) |
| `npm run check:audio` | `tests/fixtures/audio/` ses setini kontrol eder (adlar, eksikler, 16 kHz mono, .txt, dolgu yazımı, sessizlikler) |
| `npm run gen:avatars` | `public/characters/*.svg` yer tutucu avatarlar |
| `npm run gen:demo` | `data/demo/demo.json` demo oturumu |

## Mimari (kısa)

- `app/api/*` — tüm sağlayıcı çağrıları sunucuda: `character`, `tts` (Freya → ElevenLabs → OpenAI yedek zinciri), `transcribe` (whisper-1 kelime damgası), `evaluate`, `sessions`, `realtime-token` (geçici anahtar).
- `lib/metrics/*` — saf fonksiyonlar, kodla ölçüm; `lib/evidence.ts` — alıntı doğrulama (≥0,85 benzerlik, yalnız kullanıcı satırları).
- `lib/tts`, `lib/stt`, `lib/llm` — arayüz arkasında sağlayıcılar + `mock` uygulamaları.
- `server/ws-proxy.ts` — Freya WS'ye `Authorization` başlığıyla bağlanan proxy.
- `components/SessionRunner.tsx` — oturum döngüsü (dinle → karakter → ses → bitir → karne).

## Güvenlik

API anahtarları yalnız sunucuda. Gerçek hasta verisi kullanılmaz. Ham `.webm` kayıt sunucuya yazılmaz; kamera görüntüsü tarayıcıdan çıkmaz.

## Veri koruma (KVKK)

| Önlem | Nerede |
|---|---|
| Yerel veritabanı: tek dosya SQLite (`data/prova.db`), bulut yok | `lib/db.ts` |
| Karne içeriği AES-256-GCM ile şifreli; açık sütunlarda yalnızca liste özeti | `lib/storage.ts`, `lib/privacy/crypto.ts` |
| Aydınlatma metni + iki ayrı açık rıza (işleme/saklama, yurt dışı aktarım); rızasız prova başlamaz, kayıt yapılmaz | `/onay`, `app/api/consent` |
| Sahiplik: karneyi yalnızca yapan cihaz ve eğitmen görür (cihaz çerezi httpOnly, veritabanında yalnız SHA-256 özeti) | `lib/privacy/consent.ts` |
| Saklama süresi: `RETENTION_DAYS` (varsayılan 90) dolunca kayıt silinir; `secure_delete` açık | `purgeExpired` |
| Silme hakkı: tek karne silme, rızayı geri çekip bütün kayıtları silme | Karne sayfası, Karnelerim |
| Erişim kaydı: kim, hangi karneyi, ne zaman görüntüledi/indirdi/onayladı | `access_log` tablosu |
| TC kimlik, telefon, e-posta, IBAN dil modeline gitmeden ve kaydedilmeden maskelenir | `lib/privacy/mask.ts` |

**Anahtar:** `DATA_ENCRYPTION_KEY` kaybolursa kayıtlar açılamaz. `.env`'in güvenli bir yedeğini alın; anahtar sohbete yapıştırılmaz, pushlanmaz.

**Eski kayıtlar:** `data/sessions/*.json` ilk açılışta şifreli olarak veritabanına aktarılır (sahibi bilinmediği için yalnızca eğitmen görür). Düz metin kopyaları silmek için:

```powershell
npm run db:migrate -- --delete-json
```

**Eğitmen girişi:** `.env` içinde `INSTRUCTOR_PASSWORD` tanımlıysa şifre istenir ve sunucu imzalı, httpOnly bir çerez verir. Tanımlı değilse yalnız geliştirme ortamında şifresiz girilir; üretimde (`NODE_ENV=production`) eğitmen girişi kapalıdır.

## Katkı

1. Ayrı bir dalda çalışın.
2. Commit öncesi `npm run check` yeşil olmalı (typecheck + lint + unit/contract/int).
3. Anahtar, `.env`, gerçek kişi verisi ve `tests/fixtures/audio/` ses seti repoya girmez.
4. Pull request açıp kısa bir açıklama yazın.

## Lisans

Kod [MIT lisansı](LICENSE) ile açıktır. Duygu kliplerinin ve karakter görsellerinin nasıl üretildiği: [public/clips/LICENSES.md](public/clips/LICENSES.md), [public/characters/KAYNAK.md](public/characters/KAYNAK.md). Fontlar SIL Open Font License ile gelir ([assets/fonts/OFL.txt](assets/fonts/OFL.txt)). Kullanılan sağlayıcıların (OpenAI, ElevenLabs, Freya) kullanım koşulları ayrıca geçerlidir.
