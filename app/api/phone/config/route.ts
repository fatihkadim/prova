import { NextResponse } from "next/server";
import { activeConsent, viewerFromCookieHeader } from "@/lib/privacy/consent";
import { serverConfig } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store, max-age=0", pragma: "no-cache" };

/**
 * Telefon botunun SIP bilgileri. Yalnızca imzalı eğitmen girişi + açık rızası olan cihaz alır
 * (bot sayfası karakter, ses ve karne uçlarını bu cihaz adına çağırır). Yanıt önbelleğe alınmaz, loglanmaz.
 */
export async function GET(req: Request) {
  const viewer = viewerFromCookieHeader(req.headers.get("cookie"));
  if (viewer.role !== "egitmen") return NextResponse.json({ error: "Telefon botu yalnızca eğitmen girişiyle açılır." }, { status: 403, headers: NO_STORE });
  if (!activeConsent(viewer.owner)) return NextResponse.json({ error: "Önce aydınlatma metnini onaylayın." }, { status: 403, headers: NO_STORE });

  const username = serverConfig.santralSipUsername();
  const password = serverConfig.santralSipPassword();
  if (!username || !password) {
    return NextResponse.json(
      { error: ".env içinde SANTRAL_SIP_USERNAME (ya da SANTRAL_SIP_EXTENSION) ve SANTRAL_SIP_PASSWORD tanımlı değil." },
      { status: 503, headers: NO_STORE },
    );
  }
  const domain = serverConfig.santralSipDomain();
  const stun = serverConfig.santralStunUrl();
  return NextResponse.json(
    {
      wssUrl: serverConfig.santralWssUrl(),
      uri: `sip:${username}@${domain}`,
      username,
      password,
      extension: serverConfig.santralExtension() || username.split("-")[0],
      iceServers: stun && stun !== "yok" ? [{ urls: stun }] : [],
      dialPrefix: serverConfig.santralDialPrefix(),
    },
    { headers: NO_STORE },
  );
}
