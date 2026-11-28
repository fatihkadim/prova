import os from "node:os";
import path from "node:path";
import { mkdtempSync } from "node:fs";

// Integration testleri internetsiz, mock sağlayıcılarla ve geçici oturum klasörüyle çalışır.
process.env.LLM_PROVIDER = "mock";
process.env.TTS_PROVIDER = "mock";
process.env.LIVE_STT_PROVIDER = "mock";
process.env.POSTCALL_STT_PROVIDER = "mock";
process.env.SESSIONS_DIR = mkdtempSync(path.join(os.tmpdir(), "prova-sessions-"));
