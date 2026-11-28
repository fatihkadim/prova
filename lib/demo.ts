// DEMO_REPLAY: internet yokken data/demo/demo.json kayıtlı oturumunu göster (proje.md 13).
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Session } from "@/lib/types";
import { loadSession } from "@/lib/storage";

export async function loadSessionOrDemo(id: string): Promise<Session | null> {
  if (id === "demo") {
    try {
      return JSON.parse(await fs.readFile(path.resolve(process.cwd(), "data/demo/demo.json"), "utf8")) as Session;
    } catch {
      return null;
    }
  }
  return loadSession(id);
}
