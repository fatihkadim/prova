// OpenAI Realtime transkripsiyon oturumu ayarları (sunucu tarafı, /api/realtime-token kullanır).
import { serverConfig, THRESHOLDS } from "@/lib/config";

// İpucu prompt'u (FILLER_PRESERVING_PROMPT) burada KULLANILMAZ: gpt-4o-transcribe sessizlikte onu
// kullanıcı cümlesi gibi geri döndürüyordu. Dolgu sayımı konuşma sonrası whisper-1'den gelir.
export function realtimeSessionConfig() {
  return {
    expires_after: { anchor: "created_at", seconds: 600 },
    session: {
      type: "transcription",
      audio: {
        input: {
          transcription: { model: serverConfig.realtimeTranscribeModel(), language: "tr" },
          // threshold 0.6: oda gürültüsü ve hoparlör sızıntısı konuşma sayılmasın
          turn_detection: { type: "server_vad", threshold: 0.6, prefix_padding_ms: 300, silence_duration_ms: THRESHOLDS.vad.minSilenceMs },
          noise_reduction: { type: "near_field" },
        },
      },
    },
  };
}
