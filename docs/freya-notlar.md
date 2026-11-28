# Freya notları (Ek A madde 2 — doldurulacak)

| Kontrol | Sonuç |
|---|---|
| Model API'leri (TTS + STT, Closed Beta) erişimi açık mı? | |
| Kredi bakiyesi | |
| Fiyatlar (TTS / STT / WS dakika başı) | |
| Hız limitleri (429) | |
| TTS `model`: `tts-1` mi `freya-tts` mi çalışıyor? | |
| `tts-1-hd` var mı? | |

## Ses dinleme (Elif / Murat adayı)

| Ses | Not (1–5) | Yorum |
|---|---|---|
| leyla | | |
| zeynep | | |
| alev | | |
| ali | | |
| alper | | |
| mustafa | | |

## WS kaydı

Bağlantı kurulup gelen ham mesajlar `tests/fixtures/freya-ws-frames.json` dosyasına yazılacak (şu anki dosya sentetik). Şemadaki farklar:

-

## Tek curl testi

```bash
curl -s https://<FREYA_BASE>/v1/audio/speech -H "Authorization: Bearer $FREYA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"tts-1","voice":"leyla","input":"[breath] Merhaba… [pause] Nasılsınız?","response_format":"mp3"}' -o test.mp3
```
