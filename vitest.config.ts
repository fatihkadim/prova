import { defineConfig } from "vitest/config";
import path from "node:path";

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

export default defineConfig({
  resolve: { alias: { "@": root } },
  test: {
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["lib/**", "app/api/**", "server/**"],
      exclude: ["lib/**/*.json"],
      reporter: ["text-summary", "text"],
    },
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      { extends: true, test: { name: "contract", include: ["tests/contract/**/*.test.ts"] } },
      { extends: true, test: { name: "int", include: ["tests/int/**/*.test.ts"], setupFiles: ["tests/int/setup.ts"] } },
      { extends: true, test: { name: "eval", include: ["tests/eval/**/*.test.ts"], testTimeout: 120_000 } },
      { extends: true, test: { name: "live", include: ["tests/live/**/*.test.ts"], testTimeout: 60_000 } },
    ],
  },
});
