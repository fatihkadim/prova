import { NextResponse } from "next/server";
import { z } from "zod";
import type { Session } from "@/lib/types";
import { deleteSession, isValidSessionId, listSessions, loadSessionRecord, logAccess, newSessionId, saveSession, updateInstructor } from "@/lib/storage";
import { getScenario } from "@/lib/scenarios";
import { activeConsent, actorLabel, canView, viewerFromCookieHeader } from "@/lib/privacy/consent";
import { maskLines, maskPII } from "@/lib/privacy/mask";

export const runtime = "nodejs";

const NOT_FOUND = () => NextResponse.json({ error: "Oturum bulunamadı" }, { status: 404 });

/** GET ?id= → tek karne (yalnız sahibi ya da eğitmen); id yoksa görebildiği karnelerin listesi. */
export async function GET(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const rec = await loadSessionRecord(id);
    // Başkasının karnesi "yok" gibi görünür: var olduğu da sızmasın.
    if (!rec || !canView(viewer, id, rec.owner)) return NOT_FOUND();
    return NextResponse.json(rec.session);
  }
  return NextResponse.json(await listSessions(viewer.role === "egitmen" ? {} : { owner: viewer.owner }));
}

const PostSchema = z.object({
  id: z.string().optional(),
  scenarioId: z.string(),
  inputMode: z.enum(["voice", "text"]),
  dialogue: z.array(z.object({ text: z.string() }).passthrough()),
  words: z.array(z.unknown()).default([]),
  timeline: z.array(z.unknown()).default([]),
  metrics: z.record(z.string(), z.unknown()),
  evaluation: z.record(z.string(), z.unknown()),
  sttLog: z.array(z.object({ t: z.number(), text: z.string().max(2000), dropped: z.enum(["bos", "prompt", "yanki"]).nullable(), duringPlayback: z.boolean() })).max(500).optional(),
  turnLatencyMs: z.array(z.number()).max(500).optional(),
});

/** Karneyi kaydeder: geçerli açık rıza şart; kayıt bu cihaza bağlanır. */
export async function POST(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (!activeConsent(viewer.owner)) {
    return NextResponse.json({ error: "Karnenin kaydedilmesi için açık rıza gerekiyor." }, { status: 403 });
  }
  const parsed = PostSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz oturum" }, { status: 400 });
  const scenario = getScenario(parsed.data.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
  const id = parsed.data.id && isValidSessionId(parsed.data.id) ? parsed.data.id : newSessionId();
  const d = parsed.data;
  // TC kimlik, telefon, e-posta, IBAN kaydedilmeden önce maskelenir (kelime listesinde de).
  const session = {
    ...d, id, mode: scenario.mode, createdAt: new Date().toISOString(),
    dialogue: maskLines(d.dialogue),
    words: (d.words as { word?: unknown }[]).map((w) => (typeof w?.word === "string" ? { ...w, word: maskPII(w.word) } : w)),
    sttLog: d.sttLog ? maskLines(d.sttLog) : undefined,
  } as unknown as Session;
  await saveSession(session, viewer.owner);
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

/** Eğitmen onayı: yalnızca eğitmen rolü. */
export async function PATCH(req: Request) {
  const parsed = PatchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (viewer.role !== "egitmen") return NextResponse.json({ error: "Yalnızca eğitmen onaylayabilir" }, { status: 403 });
  const by = viewer.name || undefined;
  const updated = await updateInstructor(parsed.data.id, { ...parsed.data.instructor, at: new Date().toISOString(), ...(by ? { by } : {}) } as NonNullable<Session["instructor"]>);
  if (!updated) return NOT_FOUND();
  logAccess(updated.id, actorLabel(viewer, null), "onay");
  return NextResponse.json(updated);
}

/** DELETE ?id= → karneyi kalıcı olarak siler (sahibi ya da eğitmen). */
export async function DELETE(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const rec = await loadSessionRecord(id);
  if (!rec || id === "demo" || !canView(viewer, id, rec.owner)) return NOT_FOUND();
  deleteSession(id);
  return NextResponse.json({ deleted: id });
}
