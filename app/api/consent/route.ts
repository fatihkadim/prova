// Açık rıza: POST ver, GET durum, DELETE geri çek (cihazın bütün karneleri de silinir).
import { NextResponse } from "next/server";
import { z } from "zod";
import { newDeviceId, ownerHash } from "@/lib/privacy/crypto";
import { activeConsent, CONSENT_VERSION, DEVICE_COOKIE, readCookie, recordConsent, withdrawConsent } from "@/lib/privacy/consent";
import { deleteSessionsOf } from "@/lib/storage";
import { jsonBody, limitUsage } from "@/lib/guard";

export const runtime = "nodejs";

const cookieOpts = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

export async function GET(req: Request) {
  const device = readCookie(req.headers.get("cookie"), DEVICE_COOKIE);
  const c = activeConsent(device ? ownerHash(device) : null);
  return NextResponse.json({ consented: c !== null, version: CONSENT_VERSION, grantedAt: c?.grantedAt ?? null });
}

const PostSchema = z.object({ processing: z.literal(true), transfer: z.literal(true), version: z.string().optional() });

export async function POST(req: Request) {
  // Yeni cihaz kimliği üretimi sınırlı: rıza ücretli özelliklerin anahtarıdır, sınırsız kimlik basılamasın.
  const existing = readCookie(req.headers.get("cookie"), DEVICE_COOKIE);
  const limited = limitUsage("consent", existing ? ownerHash(existing) : null);
  if (limited) return limited;
  const read = await jsonBody(req, 4_000);
  if ("response" in read) return read.response;
  const parsed = PostSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Devam etmek için iki onayın da verilmesi gerekiyor." }, { status: 400 });
  }
  if (parsed.data.version && parsed.data.version !== CONSENT_VERSION) {
    return NextResponse.json({ error: "Aydınlatma metni güncellendi; sayfayı yenileyip yeniden okuyun." }, { status: 409 });
  }
  const device = existing ?? newDeviceId();
  recordConsent(ownerHash(device), { processing: true, transfer: true });
  const res = NextResponse.json({ consented: true, version: CONSENT_VERSION }, { status: 201 });
  res.cookies.set(DEVICE_COOKIE, device, cookieOpts);
  return res;
}

export async function DELETE(req: Request) {
  const device = readCookie(req.headers.get("cookie"), DEVICE_COOKIE);
  if (!device) return NextResponse.json({ deleted: 0 });
  const owner = ownerHash(device);
  withdrawConsent(owner);
  const deleted = deleteSessionsOf(owner);
  const res = NextResponse.json({ deleted });
  res.cookies.set(DEVICE_COOKIE, "", { ...cookieOpts, maxAge: 0 });
  return res;
}
