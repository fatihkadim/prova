// data/sessions/<id>.json okuma/yazma. Veritabanı yok (proje.md 0.3).
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Session } from "@/lib/types";
import { serverConfig } from "@/lib/config";

const ID_RE = /^[a-zA-Z0-9-]{4,64}$/;

export function isValidSessionId(id: string): boolean {
  return ID_RE.test(id);
}

function dir() {
  return path.resolve(process.cwd(), serverConfig.sessionsDir());
}

function fileFor(id: string) {
  if (!isValidSessionId(id)) throw new Error("Geçersiz oturum kimliği");
  return path.join(dir(), `${id}.json`);
}

export function newSessionId(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}${String(d.getSeconds()).padStart(2, "0")}`;
  return `${stamp}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function saveSession(s: Session): Promise<void> {
  await fs.mkdir(dir(), { recursive: true });
  await fs.writeFile(fileFor(s.id), JSON.stringify(s, null, 2), "utf8");
}

/** Kayıtlı demo oturumu (DEMO_REPLAY). Eğitmen onayı sonrası kopyası sessions klasörüne yazılır. */
export const DEMO_SESSION_ID = "demo";
const DEMO_FILE = () => path.resolve(process.cwd(), "data/demo/demo.json");

export async function loadSession(id: string): Promise<Session | null> {
  if (!isValidSessionId(id)) return null;
  try {
    return JSON.parse(await fs.readFile(fileFor(id), "utf8")) as Session;
  } catch {
    if (id !== DEMO_SESSION_ID) return null;
  }
  try {
    return JSON.parse(await fs.readFile(DEMO_FILE(), "utf8")) as Session;
  } catch {
    return null;
  }
}

export interface SessionSummary { id: string; scenarioId: string; mode: Session["mode"]; createdAt: string; approved: boolean }

export async function listSessions(): Promise<SessionSummary[]> {
  let files: string[] = [];
  try {
    files = (await fs.readdir(dir())).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const out: SessionSummary[] = [];
  for (const f of files) {
    const s = await loadSession(f.replace(/\.json$/, ""));
    if (s) out.push({ id: s.id, scenarioId: s.scenarioId, mode: s.mode, createdAt: s.createdAt, approved: s.instructor?.approved ?? false });
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateInstructor(id: string, instructor: NonNullable<Session["instructor"]>): Promise<Session | null> {
  const s = await loadSession(id);
  if (!s) return null;
  const updated: Session = { ...s, instructor };
  await saveSession(updated);
  return updated;
}
