// INT-TELEFON — telefon botu SIP bilgileri yalnızca imzalı eğitmen + rızalı cihaza, önbelleksiz verilir.
import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/phone/config/route";
import { consentCookie, FORGED_INSTRUCTOR_COOKIE, INSTRUCTOR_COOKIE } from "./viewer";

const req = (cookie: string) => new Request("http://test/api/phone/config", { headers: { cookie } });
const saved = { ...process.env };

afterEach(() => {
  for (const k of ["SANTRAL_SIP_USERNAME", "SANTRAL_SIP_PASSWORD", "SANTRAL_SIP_EXTENSION", "SANTRAL_STUN_URL"]) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("INT-TELEFON /api/phone/config", () => {
  it("eğitmen olmayan ya da imzasız eğitmen çerezi 403 alır, şifre dönmez", async () => {
    process.env.SANTRAL_SIP_USERNAME = "1099-TEST";
    process.env.SANTRAL_SIP_PASSWORD = "gizli-sifre";
    const device = await consentCookie();
    for (const cookie of [device, `${device}; ${FORGED_INSTRUCTOR_COOKIE}`]) {
      const res = await GET(req(cookie));
      expect(res.status).toBe(403);
      expect(await res.text()).not.toContain("gizli-sifre");
    }
  });

  it("rızası olmayan eğitmen cihazı 403", async () => {
    process.env.SANTRAL_SIP_USERNAME = "1099-TEST";
    process.env.SANTRAL_SIP_PASSWORD = "gizli-sifre";
    expect((await GET(req(INSTRUCTOR_COOKIE))).status).toBe(403);
  });

  it("ayar eksikse 503", async () => {
    delete process.env.SANTRAL_SIP_USERNAME;
    delete process.env.SANTRAL_SIP_EXTENSION;
    delete process.env.SANTRAL_SIP_PASSWORD;
    const res = await GET(req(`${await consentCookie()}; ${INSTRUCTOR_COOKIE}`));
    expect(res.status).toBe(503);
  });

  it("eğitmen + rıza: SIP bilgileri döner, önbelleğe alınmaz", async () => {
    process.env.SANTRAL_SIP_USERNAME = "1099-TEST";
    process.env.SANTRAL_SIP_PASSWORD = "gizli-sifre";
    process.env.SANTRAL_STUN_URL = "yok";
    const res = await GET(req(`${await consentCookie()}; ${INSTRUCTOR_COOKIE}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = (await res.json()) as { uri: string; extension: string; iceServers: unknown[] };
    expect(body.uri).toBe("sip:1099-TEST@cls.ncvav.com");
    expect(body.extension).toBe("1099");
    expect(body.iceServers).toEqual([]);
  });
});
