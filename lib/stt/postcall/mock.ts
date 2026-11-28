// Deterministik mock: tests/fixtures/whisper-zk-1.json ile aynı yapıda kelimeler döndürür.
import fixture from "@/tests/fixtures/whisper-zk-1.json";
import type { PostCallSTTProvider } from "./provider";

export const mockPostCallSTT: PostCallSTTProvider = {
  name: "mock",
  supportsWordTimestamps: true,
  async transcribe() {
    return { text: fixture.text, words: fixture.words, segments: [] };
  },
};
