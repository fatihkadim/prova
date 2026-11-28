import { NextResponse } from "next/server";
import { z } from "zod";
import type { Session } from "@/lib/types";
import { isValidSessionId, listSessions, loadSession, newSessionId, saveSession, updateInstructor } from "@/lib/storage";
import { getScenario } from "@/lib/scenarios";
import { parseRole } from "@/lib/role";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const s = await loadSession(id);
    return s ? NextResponse.json(s) : NextResponse.json({ error: "Oturum bulunamadı" }, { status: 404 });
  }
  return NextResponse.json(await listSessions());
}

const PostSchema = z.object({
  id: z.string().optional(),
  scenarioId: z.string(),
  inputMode: z.enum(["voice", "text"]),
  dialogue: z.array(z.unknown()),
  words: z.array(z.unknown()).default([]),
  timeline: z.array(z.unknown()).default([]),
  metrics: z.record(z.string(), z.unknown()),
  evaluation: z.record(z.string(), z.unknown()),
  sttLog: z.array(z.object({ t: z.number(), text: z.string().max(2000), dropped: z.enum(["bos", "prompt", "yanki"]).nullable(), duringPlayback: z.boolean() })).max(500).optional(),
  turnLatencyMs: z.array(z.number()).max(500).optional(),
});

export async function POST(req: Request) {
  const parsed = PostSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz oturum" }, { status: 400 });
  const scenario = getScenario(parsed.data.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
  const id = parsed.data.id && isValidSessionId(parsed.data.id) ? parsed.data.id : newSessionId();
  const session = { ...parsed.data, id, mode: scenario.mode, createdAt: new Date().toISOString() } as unknown as Session;
  await saveSession(session);
  return NextResponse.json(session, { status: 201 });
}

const PatchSchema = z.object({
  id: z.string(),
  instructor: z.object({
    approved: z.boolean(),
    edits: z.record(z.string(), z.unknown()).default({}),
    note: z.string().default(""),
  }),
});

export async function PATCH(req: Request) {
  const parsed = PatchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const { role, name } = parseRole(req.headers.get("cookie"));
  const by = role === "egitmen" && name ? name : undefined;
  const updated = await updateInstructor(parsed.data.id, { ...parsed.data.instructor, at: new Date().toISOString(), ...(by ? { by } : {}) } as NonNullable<Session["instructor"]>);
  return updated ? NextResponse.json(updated) : NextResponse.json({ error: "Oturum bulunamadı" }, { status: 404 });
}
