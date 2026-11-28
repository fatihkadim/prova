// OpenAI Realtime transkripsiyon oturumu ayarları (sunucu tarafı, /api/realtime-token kullanır).
import { serverConfig, THRESHOLDS } from "@/lib/config";
import { FILLER_PRESERVING_PROMPT } from "@/lib/stt/postcall/provider";

export function realtimeSessionConfig() {
  return {
    expires_after: { anchor: "created_at", seconds: 600 },
    session: {
      type: "transcription",
      audio: {
        input: {
          transcription: { model: serverConfig.realtimeTranscribeModel(), language: "tr", prompt: FILLER_PRESERVING_PROMPT },
          turn_detection: { type: "server_vad", silence_duration_ms: THRESHOLDS.vad.minSilenceMs },
          noise_reduction: { type: "near_field" },
        },
      },
    },
  };
}
