// INT-KVKK — şifreli yerel veritabanı, saklama süresi, eski JSON aktarımı, rıza ve geri çekme.
// Tek tek: npx vitest run --project int -t "INT-KVKK"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GET as consentGET, DELETE as consentDELETE } from "@/app/api/consent/route";
import { decrypt, encrypt, ownerHash } from "@/lib/privacy/crypto";
import { isTcKimlik, maskPII } from "@/lib/privacy/mask";
import { activeConsent, canView } from "@/lib/privacy/consent";
import { getDb, dbPath } from "@/lib/db";
import { importLegacySessions, listSessions, loadSession, purgeExpired, resetLegacyImportForTests, saveSession } from "@/lib/storage";
import type { Session } from "@/lib/types";
import { consentCookie } from "./viewer";

const SECRET = "Babam yoğun bakımda, çok korkuyorum";
const session = (id: string, createdAt = new Date().toISOString()): Session =>
  ({
    id, scenarioId: "zk-kritik-baba", mode: "zor-konusma", inputMode: "text", createdAt,
    dialogue: [{ speaker: "user", text: SECRET, t: 4000 }], words: [], timeline: [],
    metrics: {}, evaluation: { framework: "SPIKES", strengths: [], suggestions: [], summary: "" },
  }) as unknown as Session;

describe("INT-KVKK şifreleme", () => {
  it("aynı metin her seferinde farklı şifrelenir ve geri açılır; kurcalanan veri açılmaz", () => {
    const a = encrypt(SECRET);
    expect(a).not.toBe(encrypt(SECRET));
    expect(decrypt(a)).toBe(SECRET);
    const raw = Buffer.from(a.slice(3), "base64");
    raw[raw.length - 1] = raw[raw.length - 1]! ^ 1;
    expect(() => decrypt(`v1:${raw.toString("base64")}`)).toThrow();
  });

  it("veritabanı dosyasında konuşma metni düz yazı olarak geçmez", async () => {
    await saveSession(session("20261128-100000-sifre1"), ownerHash("cihaz-a-1234567890"));
    getDb().exec("PRAGMA wal_checkpoint(TRUNCATE)");
    const bytes = readFileSync(dbPath());
    expect(bytes.includes(Buffer.from("korkuyorum", "utf8"))).toBe(false);
    expect((await loadSession("20261128-100000-sifre1"))?.dialogue[0]?.text).toBe(SECRET);
  });

  it("anahtar yanlışsa kayıt açılamaz", async () => {
    await saveSession(session("20261128-100000-sifre2"), null);
    const real = process.env.DATA_ENCRYPTION_KEY;
    process.env.DATA_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString("base64");
    try {
      await expect(loadSession("20261128-100000-sifre2")).rejects.toThrow();
    } finally {
      process.env.DATA_ENCRYPTION_KEY = real;
    }
  });
});

describe("INT-KVKK saklama süresi", () => {
  it("süresi dolan karne silinir, diğeri kalır", async () => {
    const old = new Date(Date.now() - 200 * 86_400_000).toISOString();
    await saveSession(session("20260501-100000-eski01", old), null);
    await saveSession(session("20261128-100000-yeni01"), null);
    expect(purgeExpired()).toBeGreaterThanOrEqual(1);
    expect(await loadSession("20260501-100000-eski01")).toBeNull();
    expect(await loadSession("20261128-100000-yeni01")).not.toBeNull();
  });
});

describe("INT-KVKK eski JSON aktarımı", () => {
  it("data/sessions/*.json sahipsiz (yalnız eğitmen) olarak bir kez aktarılır", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "prova-legacy-"));
    writeFileSync(path.join(dir, "20261127-090000-eski02.json"), JSON.stringify(session("20261127-090000-eski02")));
    writeFileSync(path.join(dir, "bozuk.json"), "{");
    const prev = process.env.SESSIONS_DIR;
    process.env.SESSIONS_DIR = dir;
    resetLegacyImportForTests();
    try {
      expect((await importLegacySessions()).imported).toBe(1);
      expect((await importLegacySessions()).imported).toBe(0);
      expect((await listSessions()).some((s) => s.id === "20261127-090000-eski02")).toBe(true);
      expect((await listSessions({ owner: ownerHash("biri-1234567890ab") })).some((s) => s.id === "20261127-090000-eski02")).toBe(false);
      expect(canView({ role: "ogrenci", name: "", owner: ownerHash("biri-1234567890ab") }, "20261127-090000-eski02", null)).toBe(false);
      expect(canView({ role: "egitmen", name: "Hoca", owner: null }, "20261127-090000-eski02", null)).toBe(true);
    } finally {
      process.env.SESSIONS_DIR = prev;
    }
  });
});

describe("INT-KVKK rıza", () => {
  it("rıza verilir, okunur; geri çekilince o cihazın bütün karneleri silinir", async () => {
    const cookie = await consentCookie();
    const owner = ownerHash(cookie.split("=")[1]!);
    expect(activeConsent(owner)).not.toBeNull();
    expect((await (await consentGET(new Request("http://test", { headers: { cookie } }))).json()).consented).toBe(true);
    await saveSession(session("20261128-110000-rizam1"), owner);
    const res = await consentDELETE(new Request("http://test", { method: "DELETE", headers: { cookie } }));
    expect((await res.json()).deleted).toBe(1);
    expect(res.headers.get("set-cookie")).toMatch(/prova-cihaz=;/);
    expect(activeConsent(owner)).toBeNull();
    expect(await loadSession("20261128-110000-rizam1")).toBeNull();
  });
});

describe("INT-KVKK maskeleme", () => {
  it("geçerli TC kimlik, telefon, e-posta, IBAN maskelenir; rastgele sayılar ve tarih dokunulmaz", () => {
    expect(isTcKimlik("10000000146")).toBe(true);
    expect(isTcKimlik("12345678901")).toBe(false);
    expect(maskPII("Kimlik 10000000146, tel +90 532 123 45 67, ayse@ornek.com")).toBe("Kimlik [TC KİMLİK], tel [TELEFON], [E-POSTA]");
    expect(maskPII("IBAN TR33 0006 1005 1978 6457 8413 26")).toBe("IBAN [IBAN]");
    expect(maskPII("Saat 17:00'de, 48 saat kritik, 12345678901 numaralı dosya")).toBe("Saat 17:00'de, 48 saat kritik, 12345678901 numaralı dosya");
  });
});
