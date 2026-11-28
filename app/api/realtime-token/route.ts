// OpenAI Realtime transkripsiyon için kısa ömürlü (ephemeral) anahtar. Asıl anahtar yanıtta ASLA yer almaz.
import { NextResponse } from "next/server";
import { serverConfig } from "@/lib/config";
import { realtimeSessionConfig } from "@/lib/stt/live/realtime-config";
import { paidGate } from "@/lib/guard";

export async function POST(req: Request) {
  // Her anahtar operatör hesabıyla açılır: rıza + kullanım sınırı.
  const gate = paidGate(req, "realtime");
  if ("response" in gate) return gate.response;
  if (serverConfig.liveSttProvider() === "mock") {
    return NextResponse.json({ clientSecret: "mock-ephemeral", expiresAt: Math.floor(Date.now() / 1000) + 600 });
  }
  const key = serverConfig.openaiApiKey();
  if (!key) return NextResponse.json({ error: "Canlı ses tanıma yapılandırılmamış" }, { status: 500 });
  const res = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(realtimeSessionConfig()),
  }).catch(() => null);
  if (!res || !res.ok) {
    return NextResponse.json({ error: "Canlı ses tanıma oturumu açılamadı" }, { status: 502 });
  }
  const body = (await res.json()) as { value: string; expires_at: number };
  return NextResponse.json({ clientSecret: body.value, expiresAt: body.expires_at });
}
