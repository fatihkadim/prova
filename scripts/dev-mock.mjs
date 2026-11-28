// Anahtarsız geliştirme: tüm sağlayıcılar mock, demo karnesi açık. Kullanım: npm run dev:mock [-- -p 3000]
// Sunucu hazır olunca rotalar önceden derlenir (scripts/dev-warmup.mjs).
import { runNextDev } from "./dev-warmup.mjs";

runNextDev({
  ...process.env,
  LLM_PROVIDER: "mock",
  TTS_PROVIDER: "mock",
  LIVE_STT_PROVIDER: "mock",
  POSTCALL_STT_PROVIDER: "mock",
  DEMO_REPLAY: "1",
  // Mock geliştirme ayrı bir veritabanı ve herkese açık sabit bir deneme anahtarı kullanır (gerçek kayıt yok).
  DB_PATH: process.env.DB_PATH_MOCK || "data/prova-mock.db",
  DATA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
});
