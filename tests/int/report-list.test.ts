// INT-LIST — "Karnelerim" listesi: kaydedilen her prova en yenisi üstte, puan ve süreyle gelir.
// Tek tek: npx vitest run --project int -t "INT-LIST"
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadSession, listSessions, saveSession } from "@/lib/storage";
import type { Session } from "@/lib/types";

let prevDir: string | undefined;

beforeAll(async () => {
  prevDir = process.env.SESSIONS_DIR;
  process.env.SESSIONS_DIR = mkdtempSync(path.join(os.tmpdir(), "prova-list-"));
  const demo = (await loadSession("demo"))!;
  const stamps = ["2026-11-28T10:00:00.000Z", "2026-11-28T12:00:00.000Z", "2026-11-28T11:00:00.000Z"];
  for (const [i, createdAt] of stamps.entries()) {
    await saveSession({ ...demo, id: `liste-${i}`, createdAt } as Session);
  }
});

afterAll(() => {
  process.env.SESSIONS_DIR = prevDir;
});

describe("INT-LIST karne listesi", () => {
  it("üç prova da listelenir, en yenisi üstte; puan ve süre özetlenir", async () => {
    const list = await listSessions();
    expect(list.map((s) => s.id)).toEqual(["liste-1", "liste-2", "liste-0"]);
    for (const s of list) {
      expect(s.durationSec).toBeGreaterThan(0);
      expect(s.score === null || (s.score >= 1 && s.score <= 5)).toBe(true);
    }
  });
});
