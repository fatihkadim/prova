import { NextResponse } from "next/server";
import { z } from "zod";
import type { Session } from "@/lib/types";
import { DEMO_SESSION_ID, deleteSession, insertNewSession, listSessions, loadSessionRecord, logAccess, newSessionId, updateInstructor } from "@/lib/storage";
import { getScenario } from "@/lib/scenarios";
import { activeConsent, actorLabel, canView, viewerFromCookieHeader } from "@/lib/privacy/consent";
import { maskLines, maskPII } from "@/lib/privacy/mask";
import { verifySeal } from "@/lib/privacy/seal";
import { jsonBody, jsonSizeAtMost, limitUsage } from "@/lib/guard";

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
    logAccess(id, actorLabel(viewer, rec.owner), "goruntuleme");
    return NextResponse.json(rec.session);
  }
  return NextResponse.json(await listSessions(viewer.role === "egitmen" ? {} : { owner: viewer.owner }));
}

/** Kayıt gövdesinin üst sınırı ve alan sınırları (bir prova en fazla ~1 saat; fazlası kötüye kullanımdır). */
const MAX_BODY = 4_000_000;

const PostSchema = z.object({
  // Eski istemciler id gönderebilir: yok sayılır, kimliği her zaman sunucu üretir (başka karnenin üzerine yazılamaz).
  id: z.string().max(64).optional(),
  scenarioId: z.string().max(100),
  inputMode: z.enum(["voice", "text"]),
  dialogue: z.array(z.object({ text: z.string().max(4000) }).passthrough()).max(800),
  words: z.array(z.unknown()).max(20_000).default([]),
  timeline: z.array(z.unknown()).max(5_000).default([]),
  metrics: z.record(z.string(), z.unknown()).refine(jsonSizeAtMost(200_000), "metrik çok büyük"),
  evaluation: z.record(z.string(), z.unknown()).refine(jsonSizeAtMost(200_000), "değerlendirme çok büyük"),
  // /api/evaluate'in mührü: karne, bu konuşmanın sunucu değerlendirmesi olmalı.
  seal: z.string().max(100),
  sttLog: z.array(z.object({ t: z.number(), text: z.string().max(2000), dropped: z.enum(["bos", "prompt", "yanki"]).nullable(), duringPlayback: z.boolean() })).max(500).optional(),
  turnLatencyMs: z.array(z.number()).max(500).optional(),
  // Telefon botundan gelen görüşme: rıza telefonda sözlü ya da tuşla alındı (arayan numarası hiç gönderilmez).
  channel: z.enum(["web", "telefon"]).optional(),
  phoneConsent: z.object({ method: z.enum(["soz", "tus"]), at: z.string().max(40) }).optional(),
});

/** Karneyi kaydeder: geçerli açık rıza şart; kayıt bu cihaza bağlanır. */
export async function POST(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (!activeConsent(viewer.owner)) {
    return NextResponse.json({ error: "Karnenin kaydedilmesi için açık rıza gerekiyor." }, { status: 403 });
  }
  const limited = limitUsage("session-save", viewer.owner);
  if (limited) return limited;
  const read = await jsonBody(req, MAX_BODY);
  if ("response" in read) return read.response;
  const parsed = PostSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz oturum" }, { status: 400 });
  const scenario = getScenario(parsed.data.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Senaryo bulunamadı" }, { status: 404 });
  const { id: _clientId, seal, ...d } = parsed.data;
  void _clientId;
  // TC kimlik, telefon, e-posta, IBAN kaydedilmeden önce maskelenir (kelime listesinde de).
  const dialogue = maskLines(d.dialogue);
  if (!verifySeal(seal, scenario.id, dialogue as { speaker?: unknown; text: string }[], d.evaluation)) {
    return NextResponse.json({ error: "Karne doğrulanamadı: değerlendirme bu konuşmanın sunucu değerlendirmesi değil. Provayı yeniden bitirip karneyi tekrar oluşturun." }, { status: 400 });
  }
  const session = {
    ...d, id: newSessionId(), mode: scenario.mode, createdAt: new Date().toISOString(),
    dialogue,
    words: (d.words as { word?: unknown }[]).map((w) => (typeof w?.word === "string" ? { ...w, word: maskPII(w.word) } : w)),
    sttLog: d.sttLog ? maskLines(d.sttLog) : undefined,
  } as unknown as Session;
  // Rıza bu arada geri çekildiyse (aynı anda DELETE /api/consent) kayıt yapılmaz.
  if (!activeConsent(viewer.owner)) {
    return NextResponse.json({ error: "Karnenin kaydedilmesi için açık rıza gerekiyor." }, { status: 403 });
  }
  if (!(await insertNewSession(session, viewer.owner))) {
    return NextResponse.json({ error: "Karne kaydedilemedi, lütfen tekrar deneyin." }, { status: 409 });
  }
  return NextResponse.json(session, { status: 201 });
}

const PatchSchema = z.object({
  id: z.string().max(64),
  instructor: z.object({
    approved: z.boolean(),
    edits: z.record(z.string(), z.unknown()).refine(jsonSizeAtMost(100_000), "düzeltme çok büyük").default({}),
    note: z.string().max(4000).default(""),
  }),
});

/** Eğitmen onayı: yalnızca eğitmen rolü (imzalı eğitmen çerezi). */
export async function PATCH(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (viewer.role !== "egitmen") return NextResponse.json({ error: "Yalnızca eğitmen onaylayabilir" }, { status: 403 });
  const read = await jsonBody(req, 200_000);
  if ("response" in read) return read.response;
  const parsed = PatchSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  if (parsed.data.id === DEMO_SESSION_ID) return NOT_FOUND();
  const by = viewer.name || undefined;
  const updated = await updateInstructor(parsed.data.id, { ...parsed.data.instructor, at: new Date().toISOString(), ...(by ? { by } : {}) } as NonNullable<Session["instructor"]>);
  if (!updated) return NOT_FOUND();
  logAccess(updated.id, actorLabel(viewer, null), "onay");
  return NextResponse.json(updated);
}

/** DELETE ?id= → karneyi kalıcı olarak siler (sahibi ya da eğitmen). Silme işlemi erişim kaydına geçer. */
export async function DELETE(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const rec = await loadSessionRecord(id);
  if (!rec || id === DEMO_SESSION_ID || !canView(viewer, id, rec.owner)) return NOT_FOUND();
  deleteSession(id);
  logAccess(id, actorLabel(viewer, rec.owner), "silme");
  return NextResponse.json({ deleted: id });
}
