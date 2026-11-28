import os from "node:os";
import path from "node:path";
import { mkdtempSync } from "node:fs";

// Integration testleri internetsiz, mock sağlayıcılarla ve geçici oturum klasörüyle çalışır.
process.env.LLM_PROVIDER = "mock";
process.env.TTS_PROVIDER = "mock";
process.env.LIVE_STT_PROVIDER = "mock";
process.env.POSTCALL_STT_PROVIDER = "mock";
process.env.SESSIONS_DIR = mkdtempSync(path.join(os.tmpdir(), "prova-sessions-"));
// Her test dosyası kendi geçici veritabanını ve sabit bir test anahtarını kullanır (gerçek anahtar değil).
process.env.DB_PATH = path.join(mkdtempSync(path.join(os.tmpdir(), "prova-db-")), "test.db");
process.env.DATA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");

// TTS sağlayıcı sağlığı süreç içinde tutulur (kredisi biten atlanır); testler birbirini etkilemesin.
import { beforeEach } from "vitest";
import { resetTtsHealthForTests } from "@/lib/tts";
beforeEach(() => resetTtsHealthForTests());
