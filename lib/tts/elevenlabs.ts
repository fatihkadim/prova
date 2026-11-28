// ElevenLabs v3 — yedek TTS. Duygu metnin başına [sad]/[crying]… etiketiyle verilir.
import { serverConfig } from "@/lib/config";
import { buildElevenLabsText } from "./freya-tags";
import { TTSProviderError, type TTSProvider } from "./provider";

export const elevenlabsTTS: TTSProvider = {
  name: "elevenlabs",
  contentType: "audio/mpeg",
  // Ses kimliği karakter başına da verilebildiği için yalnızca anahtar şart; ses yoksa synthesize hata verir, zincir sonrakine geçer.
  isConfigured: () => serverConfig.elevenlabsApiKey() !== "",
  async synthesize(req, signal) {
    const voice = req.voiceId || serverConfig.elevenlabsVoiceId();
    if (!voice) throw new TTSProviderError("elevenlabs", null, "ses kimliği yok (ELEVENLABS_VOICE_ID)");
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
      {
        method: "POST",
        signal,
        headers: { "xi-api-key": serverConfig.elevenlabsApiKey(), "content-type": "application/json", accept: "audio/mpeg" },
        body: JSON.stringify({ text: buildElevenLabsText(req.text, req.emotion), model_id: serverConfig.elevenlabsModel(), language_code: "tr" }),
      },
    ).catch((e: unknown) => {
      throw new TTSProviderError("elevenlabs", null, e instanceof Error ? e.message : String(e));
    });
    if (!res.ok || !res.body) throw new TTSProviderError("elevenlabs", res.status, `HTTP ${res.status}`);
    return res.body;
  },
};
