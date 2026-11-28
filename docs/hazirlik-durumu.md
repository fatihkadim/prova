# Hackathon öncesi hazırlık durumu (Ek A)

> Güncelleme: 26 Kasım. Hackathon 28–29 Kasım.
> ✅ = repoda hazır · 📝 = taslak hazır, sizin kontrolünüz gerekli · 👤 = sizin yapmanız gereken (anahtar, kayıt, kişi, donanım)

## ⚠️ Önce: "önceden kod yazılmaz" riski

proje.md §17 ve Ek A, kurallar açıklanmadan **kod yazılmayacağını** söylüyor. Bu repo kodun iskeletini içeriyor. Kurallar önceden yazılmış kodu yasaklarsa:
- Ürün kodu (`app/`, `components/`, `lib/`, `server/`) kullanılmamalı; 0. saatte proje.md'den yeniden yazılır (bu repo referans olarak bile kullanılmamalı, kurala göre karar verin).
- İçerik (`lib/scenarios/*.json`, `lib/metrics/lexicons/*`, `tests/fixtures/*`, `docs/*`, görseller, klipler) ve bench script'leri büyük olasılıkla serbesttir (Ek A notu), ama kurallarla teyit edin.

## Çarşamba — Hesaplar ve kayıtlar

| # | Madde | Durum |
|---|---|---|
| 1 | Freya API anahtarı | 👤 |
| 2 | Freya panel kontrolleri | 👤 — şablon: [freya-notlar.md](freya-notlar.md). WS mesajlarını kaydedince `tests/fixtures/freya-ws-frames.json` (şu an **SENTETİK**) gerçek kayıtla değiştirilmeli. |
| 3 | OpenAI kredi + aylık limit | 👤 |
| 4 | ElevenLabs + Gemini anahtarları | 👤 (Gemini LLM adaptörü şimdilik stub) |
| 5 | Test ses seti (3 kişi × 9 dosya + .txt) | 👤 → `tests/fixtures/audio/`. Okuma metinleri: [ses-seti-metinleri.pdf](ses-seti-metinleri.pdf) (PC/Audacity), [ses-seti-metinleri-iphone.pdf](ses-seti-metinleri-iphone.pdf) (iPhone; .m4a'ları `tests/fixtures/audio/iphone/`'a koyup `npm run convert:audio`). Bitince `npm run check:audio` ile kontrol edin (hata varsa düzeltip tekrar çalıştırın). `zk-demo_<kişi>.wav` dosyalarından birini `zk-demo.wav` olarak kopyalarsanız E2E-2 sesli test otomatik açılır. |

## Perşembe — Testler ve kararlar

Script'ler hazır ✅; çalıştırmak anahtar ve ses seti ister 👤. Sonuçlar otomatik olarak [bench-results.md](bench-results.md) dosyasına eklenir.

| # | Madde | Komut |
|---|---|---|
| 6 | Dolgu koruma | `npm run bench:stt` (bench-fillers dahil) |
| 7 | Konuşma sonu STT WER | `npm run bench:stt` |
| 8 | Canlı STT gecikme | `npm run bench:live` (Freya için önce `npm run ws-proxy`) |
| 9 | TTS TTFB + dinleme | `npm run bench:tts` → mp3'ler `bench-out/`'a; dinleme notlarını elle yazın |
| 10 | Oturum maliyeti | `npm run bench:cost` — `scripts/provider-bench/bench-cost.ts` içindeki `PRICES` değerlerini fiyat sayfalarından doldurun (şu an `null`) |
| 11 | ≥10 tekrar, p50/p90 | varsayılan 10 tekrar (`BENCH_REPS` ile değişir) |
| 12 | Açık kararları kapat | aşağıdaki tablo + `.env.example` |

### Açık kararlar (§17) — iskelette kullanılan varsayılanlar

| Karar | Varsayılan (.env.example) | Nerede değişir |
|---|---|---|
| Birincil TTS | `TTS_PROVIDER=freya` | bench-tts sonrası |
| Canlı STT | `LIVE_STT_PROVIDER=openai-realtime` | bench-live sonrası. **Not:** OpenAI Realtime transkripsiyon (WebRTC, `/v1/realtime/calls`) gerçek anahtarla henüz denenmedi. |
| Konuşma sonu STT | `POSTCALL_STT_PROVIDER=whisper` (kesin) | — |
| Dolgu kaynağı | `FILLER_SOURCE=whisper` | bench-fillers sonrası |
| Ses seçimi | Elif=`leyla`, Murat=`ali` | `lib/scenarios/zk-*.json` → `character.voice` |
| `CHARACTER_MODEL` / `EVALUATOR_MODEL` | .env.example'daki değerler | bench-roundtrip sonrası |
| Zaman aşımları | karakter 6 sn (`CHARACTER_TIMEOUT_MS`), TTS ilk ses 4 sn (`TTS_TIMEOUT_MS`) | .env |

## Perşembe–Cuma — İçerik

| # | Madde | Durum |
|---|---|---|
| 13 | İki ZK senaryosu | 📝 `lib/scenarios/zk-kritik-baba.json`, `zk-ofkeli-ogul.json` — metni gözden geçirin |
| 14 | Hemşirelik hocası kontrolü | 👤 |
| 15 | SPIKES örnek cümleleri | 📝 [spikes-ornek-cumleler.md](spikes-ornek-cumleler.md) |
| 16 | Dolgu/jargon sözlükleri | 📝 `lib/metrics/lexicons/fillers.tr.json`, `jargon.tr.json` genişletildi — gözden geçirin |
| 17 | 3 altın transkript | 📝 `tests/fixtures/transcripts/good|bad|partial.json` |
| 18 | 7 duygu klibi + lisans | 👤 → `public/clips/<id>.mp3`; lisans: [public/clips/LICENSES.md](../public/clips/LICENSES.md). Klip yokken oynatıcı sessizce atlar. |
| 19 | Karakter görselleri | 📝 `public/characters/*.svg` yer tutucu soyut avatarlar (`npm run gen:avatars`). Daha iyisi gelirse aynı isimlerle değiştirin. |

## Cuma — Sunum, çanta, 0. saat (20–32)

Hepsi 👤: sunum, demo metni, jüri soruları, görev dağılımı, kurulumlar (Node LTS, Git, Chrome, ffmpeg), donanım, anahtarların şifre yöneticisinde olması (**.env repoya girmez**, `.gitignore`'da), USB/bulut yedeği, kuralları okumak.

Madde 22 (jüri soruları) için kodda hazır cevap noktaları: maliyet → `bench:cost`; gizlilik → ham ses saklanmıyor, anahtarlar sunucuda; doğruluk → metrikler kodla + alıntı doğrulama + `test:eval`.

## Değiştirilmesi gereken sentetik dosyalar

- `tests/fixtures/freya-ws-frames.json` — gerçek WS kaydıyla
- `tests/fixtures/providers/whisper-verbose.json`, `freya-stt-verbose.json` — gerçek API cevabıyla (ses setinden bir dosya gönderip kaydedin)
