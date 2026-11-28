# Prova — Türkçe İletişim Becerisi Koçu

IZUVERSE Hackathon projesi. Kullanıcı sesli ya da yazılı olarak bir karakterle zor bir konuşma yapar (Zor Konuşma: SPIKES; Sahne: sunum/STAR), sonunda **kanıta dayalı bir karne** alır. Metrikler (konuşma hızı, uzun duraklar, dolgu kelimeleri, söz kesme, sessizlik toleransı, jargon, tek düzelik) **kodla** hesaplanır; LLM yalnızca karakteri oynar ve değerlendirmeyi yazar, alıntılar kullanıcının gerçek cümleleriyle doğrulanır.

Tam şartname: [docs/proje.md](docs/proje.md). Hackathon öncesi durum: [docs/hazirlik-durumu.md](docs/hazirlik-durumu.md).

## Kurulum

```powershell
npm install
copy .env.example .env   # anahtarları doldurun — .env repoya GİRMEZ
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

API anahtarları yalnız sunucuda. Gerçek hasta verisi kullanılmaz. Ham `.webm` kayıt saklanmaz (yalnız transkript ve metrikler, `data/sessions/`).
