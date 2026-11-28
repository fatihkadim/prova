# Duygu klipleri — kaynak (Ek A madde 18)

Klipler karakterin kendi sesiyle, ses klasörüne göre durur: `public/clips/<voiceId>/<id>.mp3`
(Elif = `leyla`, Derya = `zeynep`; sahne/mülakat varsayılanı `leyla`). Klip yoksa oynatıcı sessizce atlar.

**Kaynak:** Freya TTS (`tts-1-hd`) ile ekibin kendi hesabından 28 Kasım 2026'da üretildi; üçüncü taraf kaydı yok.
Baştaki/sondaki sessizlik kırpıldı, ses düzeyi eşitlendi (ffmpeg `silenceremove` + `loudnorm` + kısa fade).
Whisper ile geri dinlenip okunuşu kontrol edildi.

| id | Freya'ya giden metin | Ne zaman çalar |
|---|---|---|
| hmm | `Hımm.` | Kullanıcı susunca bekleme (sakin, endişeli) |
| sigh_soft | `Hıh…` | Bekleme (rahatlamış) / karakter turu |
| sigh_heavy | `Ahh… of…` | Bekleme (üzgün, ağlıyor) / karakter turu |
| sob | `Hıh… hıh…` | Karakter turu (ağlıyor) |
| cry_short | `Ah… ah…` | Karakter turu (ağlıyor) |
| angry_exhale | `Öff!` | Karakter turu (öfkeli) |
| gasp | `Aa!` | Karakter turu (şokta) |

Yeni karakter sesi eklenirse aynı metinlerle o ses için de klasör üretilmeli.
