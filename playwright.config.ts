import { defineConfig, devices, chromium } from "@playwright/test";
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { E2E_DATA_KEY, E2E_DB_PATH, E2E_DEVICE_ID, e2eSeenOrigins } from "./tests/e2e/env";

// E2E-2 için kaydedilmiş demo sesi (Ek B madde 8). Yoksa Chrome'un sentetik sesi kullanılır.
const fakeAudio = path.resolve("tests/fixtures/audio/zk-demo.wav");

// Tarayıcı: PW_CHANNEL verildiyse o (ör. chrome, msedge). Verilmediyse Playwright'ın kendi Chromium'u;
// o indirilmemişse (npx playwright install yapılmamışsa) bilgisayardaki Chrome'a düşülür.
function pickChannel(): string | undefined {
  if (process.env.PW_CHANNEL) return process.env.PW_CHANNEL;
  try {
    if (existsSync(chromium.executablePath())) return undefined;
  } catch {
    /* tarayıcı kayıtlı değil */
  }
  return "chrome";
}
const channel = pickChannel();

export default defineConfig({
  testDir: "tests/e2e",
  // Test cihazı için açık rızayı önceden kaydeder (tests/e2e/global-setup.ts).
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 120_000,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3100",
    // Rol seçilmiş gelir (yoksa "/" giriş ekranına yönlenir). Eğitmen testleri helpers.asInstructor kullanır.
    storageState: {
      cookies: [
        { name: "prova-rol", value: "ogrenci", domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" },
        // Rıza vermiş test cihazı (global-setup.ts); rıza ekranı testleri çerezsiz bağlam kullanır.
        { name: "prova-cihaz", value: E2E_DEVICE_ID, domain: "localhost", path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" },
      ],
      origins: e2eSeenOrigins(),
    },
    permissions: ["microphone", "camera"],
    channel,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        "--autoplay-policy=no-user-gesture-required",
        ...(existsSync(fakeAudio) ? [`--use-file-for-fake-audio-capture=${fakeAudio}`] : []),
      ],
    },
  },
  projects: [
    // Hızlı ayakta mı kontrolleri: npm run test:smoke  (tek tek: npx playwright test -g "SMOKE-03")
    { name: "smoke", testMatch: /smoke\.spec\.ts/, use: { ...devices["Desktop Chrome"], channel } },
    // Uçtan uca kullanıcı akışları: npm run test:e2e  (tek tek: npx playwright test -g "E2E-07")
    { name: "e2e", testMatch: /(flows|integration)\.spec\.ts/, use: { ...devices["Desktop Chrome"], channel } },
  ],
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
      // Ayrı derleme klasörü: 3000'de açık dev sunucusunun .next'ini bozmaz (bkz. next.config.ts).
      NEXT_DIST_DIR: ".next-e2e",
      // Proje dışında: proje içine yazılan dosyalar dev sunucusunda Fast Refresh tetikleyip yönlendirmeyi bozuyordu.
      SESSIONS_DIR: path.join(os.tmpdir(), "prova-sessions-e2e"),
      CUSTOM_SCENARIOS_DIR: path.join(os.tmpdir(), "prova-senaryolar-e2e"), // testlerin ürettiği senaryolar gerçek data/ klasörüne yazılmasın
      // E2E kendi veritabanını ve sabit test anahtarını kullanır (gerçek kayıtlara ve anahtara dokunmaz).
      DB_PATH: E2E_DB_PATH,
      DATA_ENCRYPTION_KEY: E2E_DATA_KEY,
      DEMO_REPLAY: "1",
    },
  },
});
