// INT-ERISIM — erişim kaydı boşlukları ve eğitmen yapay zekâ uçlarının gövde sınırı.
// Tek tek: npx vitest run --project int -t "INT-ERISIM"
import { describe, expect, it } from "vitest";
import { accessLog, purgeExpired, saveSession, SYSTEM_RETENTION_ACTOR } from "@/lib/storage";
import { openSessionForView } from "@/lib/privacy/access";
import { viewerFromCookieHeader } from "@/lib/privacy/consent";
import { ownerHash } from "@/lib/privacy/crypto";
import { POST as assistPOST } from "@/app/api/instructor-assist/route";
import { POST as generatePOST } from "@/app/api/scenarios/generate/route";
import { POST as dryRunPOST } from "@/app/api/scenarios/dry-run/route";
import type { Session } from "@/lib/types";
import { INSTRUCTOR_COOKIE } from "./viewer";

const session = (id: string, createdAt = new Date().toISOString()): Session =>
  ({
    id, scenarioId: "zk-kritik-baba", mode: "zor-konusma", inputMode: "text", createdAt,
    dialogue: [{ speaker: "user", text: "Merhaba", t: 1000 }], words: [], timeline: [],
    metrics: {}, evaluation: { framework: "SPIKES", strengths: [], suggestions: [], summary: "" },
  }) as unknown as Session;

describe("INT-ERISIM erişim kaydı", () => {
  it("saklama süresi dolan karne otomatik silinince kayda 'sistem' olarak geçer", async () => {
    const old = new Date(Date.now() - 400 * 86_400_000).toISOString();
    await saveSession(session("20250101-100000-sure01", old), null);
    expect(purgeExpired()).toBeGreaterThanOrEqual(1);
    expect(accessLog("20250101-100000-sure01")).toContainEqual(expect.objectContaining({ actor: SYSTEM_RETENTION_ACTOR, action: "silme" }));
  });

  it("eğitmen karneyi açınca görüntüleme kayda geçer; yetkisiz kişi açamaz ve kayıt yazılmaz", async () => {
    const id = "20261128-110000-egtgor";
    await saveSession(session(id), ownerHash("baska-cihaz-1234567890"));
    const stranger = await openSessionForView(viewerFromCookieHeader("prova-cihaz=yabanci-cihaz-1234567890"), id);
    expect(stranger).toBeNull();
    expect(accessLog(id)).toEqual([]);
    const rec = await openSessionForView(viewerFromCookieHeader(INSTRUCTOR_COOKIE), id);
    expect(rec?.session.id).toBe(id);
    expect(accessLog(id)).toContainEqual(expect.objectContaining({ actor: "egitmen:Test Hoca", action: "goruntuleme" }));
  });
});

describe("INT-ERISIM gövde sınırı", () => {
  const big = (field: string) => JSON.stringify({ [field]: "x".repeat(300_000) });
  const req = (body: string) => new Request("http://test", { method: "POST", headers: { cookie: INSTRUCTOR_COOKIE }, body });

  it("eğitmen asistanı, senaryo üretici ve deneme konuşması çok büyük gövdeyi reddeder (413)", async () => {
    expect((await assistPOST(req(big("id")))).status).toBe(413);
    expect((await generatePOST(req(big("description")))).status).toBe(413);
    expect((await dryRunPOST(req(big("scenario")))).status).toBe(413);
  });
});
