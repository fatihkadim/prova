// Anahtarsız geliştirme: tüm sağlayıcılar mock, demo karnesi açık. Kullanım: npm run dev:mock [-- -p 3000]
import { spawn } from "node:child_process";

const env = {
  ...process.env,
  LLM_PROVIDER: "mock",
  TTS_PROVIDER: "mock",
  LIVE_STT_PROVIDER: "mock",
  POSTCALL_STT_PROVIDER: "mock",
  DEMO_REPLAY: "1",
};
const child = spawn("npx", ["next", "dev", ...process.argv.slice(2)], { env, stdio: "inherit", shell: true });
child.on("exit", (code) => process.exit(code ?? 0));
