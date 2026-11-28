import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";

// E2E-2 için kaydedilmiş demo sesi (Ek B madde 8). Yoksa Chrome'un sentetik sesi kullanılır.
const fakeAudio = path.resolve("tests/fixtures/audio/zk-demo.wav");

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  workers: 1,
  use: {
    baseURL: "http://localhost:3100",
    permissions: ["microphone", "camera"],
    // PW_CHANNEL=chrome → yüklü Chrome (npx playwright install gerekmez)
    channel: process.env.PW_CHANNEL || undefined,
    launchOptions: {
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        "--autoplay-policy=no-user-gesture-required",
        ...(existsSync(fakeAudio) ? [`--use-file-for-fake-audio-capture=${fakeAudio}`] : []),
      ],
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL || undefined } }],
  webServer: {
    command: "npx next dev -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      LLM_PROVIDER: "mock",
      TTS_PROVIDER: "mock",
      LIVE_STT_PROVIDER: "mock",
      POSTCALL_STT_PROVIDER: "mock",
      // Proje dışında: proje içine yazılan dosyalar dev sunucusunda Fast Refresh tetikleyip yönlendirmeyi bozuyordu.
      SESSIONS_DIR: path.join(os.tmpdir(), "prova-sessions-e2e"),
      DEMO_REPLAY: "1",
    },
  },
});
