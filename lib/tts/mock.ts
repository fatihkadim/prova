// Testlerde ve internetsiz demoda sessiz wav döndürür. Süre metin uzunluğuyla orantılı.
import { makeSilentWav } from "@/lib/audio/wav";
import { bytesToStream, type TTSProvider } from "./provider";

export const mockTTS: TTSProvider = {
  name: "mock",
  contentType: "audio/wav",
  isConfigured: () => true,
  async synthesize(req) {
    const ms = Math.min(4000, 300 + req.text.length * 20);
    return bytesToStream(makeSilentWav(ms));
  },
};
