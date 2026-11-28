import { NextResponse } from "next/server";
import { transcribeWithFallback } from "@/lib/stt/postcall";
import { STTProviderError } from "@/lib/stt/postcall/provider";
import { paidGate, tooLarge } from "@/lib/guard";

/** En büyük ses yüklemesi: ~25 MB (yazıya dökme sağlayıcılarının üst sınırı). */
const MAX_UPLOAD = 25 * 1024 * 1024;

// Ham .webm transkripsiyondan sonra saklanmaz (proje.md 16): yalnızca bellekte işlenir.
export async function POST(req: Request) {
  const gate = paidGate(req, "transcribe");
  if ("response" in gate) return gate.response;
  // Boyut, gövde belleğe alınmadan önce bildirilen uzunluktan denetlenir; uzunluksuz (chunked) yükleme kabul edilmez.
  const declared = Number(req.headers.get("content-length") ?? "");
  if (!Number.isFinite(declared) || declared <= 0) {
    return NextResponse.json({ error: "Ses dosyasının boyutu bildirilmeli" }, { status: 411 });
  }
  if (declared > MAX_UPLOAD) return tooLarge();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ error: "Ses dosyası (file) gerekli" }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD) return tooLarge();
  try {
    const out = await transcribeWithFallback(file);
    return NextResponse.json({ text: out.text, words: out.words, segments: out.segments, provider: out.provider, notice: out.notice });
  } catch (e) {
    const message = e instanceof STTProviderError ? e.userMessage : "Konuşma yazıya dökülemedi.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
