import { NextResponse } from "next/server";
import { transcribeWithFallback } from "@/lib/stt/postcall";
import { STTProviderError } from "@/lib/stt/postcall/provider";

// Ham .webm transkripsiyondan sonra saklanmaz (proje.md 16): yalnızca bellekte işlenir.
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ error: "Ses dosyası (file) gerekli" }, { status: 400 });
  }
  try {
    const out = await transcribeWithFallback(file);
    return NextResponse.json({ text: out.text, words: out.words, segments: out.segments, provider: out.provider, notice: out.notice });
  } catch (e) {
    const message = e instanceof STTProviderError ? e.userMessage : "Konuşma yazıya dökülemedi.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
