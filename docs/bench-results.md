# Bench sonuçları

> Script'ler bu dosyaya otomatik ekler. Her ölçüm en az 10 tekrar (`BENCH_REPS`); p50 / p90.
> Henüz ölçüm yok — anahtarlar ve `tests/fixtures/audio/` ses seti gelince `npm run bench`.

## bench-postcall-stt — 2026-11-28 08:12

| Motor | WER p50 | WER p90 | Kelime damgası | Süre p50 (clean-short) | Süre p90 | Hata |
| --- | --- | --- | --- | --- | --- | --- |
| freya-stt | %18.5 | %31.6 | yok | 869 ms | 959 ms | 0 |
| whisper-1 (prompt'lu) | %8.3 | %14.8 | var | 1330 ms | 2567 ms | 0 |
| whisper-1 (prompt'suz) | %13.8 | %37.0 | var | 1351 ms | 2564 ms | 0 |
| gpt-4o-transcribe (prompt'lu) | %5.3 | %82.8 | yok | 809 ms | 873 ms | 0 |

- 17 kayıt. Karar → POSTCALL_STT_PROVIDER (zaman damgası için whisper-1 kesin).

## bench-fillers (dosya STT) — 2026-11-28 08:12

| Motor | Doğru transkriptteki dolgu | Korunan | Korunma oranı |
| --- | --- | --- | --- |
| freya-stt | 36 | 26 | %72.2 |
| whisper-1 (prompt'lu) | 36 | 31 | %86.1 |
| whisper-1 (prompt'suz) | 36 | 19 | %52.8 |
| gpt-4o-transcribe (prompt'lu) | 36 | 16 | %44.4 |

- fillers-heavy_* ve noisy_* kayıtları. Freya WS sonucu bench-live-stt'de. Karar → FILLER_SOURCE.

## bench-live-stt — 2026-11-28 08:20

| Sağlayıcı | Bitiş→nihai p50 | p90 | WER p50 | Dolgu korunma | Ölçüm | Hata |
| --- | --- | --- | --- | --- | --- | --- |
| Freya WS | 700 ms | 854 ms | %20.4 | %83.3 | 10 | 0 |
| OpenAI Realtime | 808 ms | 1349 ms | %11.1 | %72.2 | 10 | 0 |

- Freya: tur kapanışı = max(son final gecikmesi, FREYA_TURN_SETTLE_MS=700). Realtime: server VAD 600 ms dahil.
- Karar → LIVE_STT_PROVIDER.
