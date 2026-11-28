// Kullanıcının kendi senaryosu: tariften üretilir, kaydedilir, yalnızca sahibine görünür ve açılır.
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DELETE, GET, POST } from "@/app/api/my-scenarios/route";
import { DELETE as instructorDELETE, POST as instructorPOST } from "@/app/api/scenarios/route";
import { allScenarios, canUseScenario, getScenario, scenariosByMode } from "@/lib/scenarios";
import { viewerFromCookieHeader } from "@/lib/privacy/consent";
import { resetRateLimitsForTests } from "@/lib/rate-limit";
import type { Scenario } from "@/lib/types";
import { consentCookie, INSTRUCTOR_COOKIE } from "./viewer";

const req = (method: string, cookie: string, body?: unknown, query = "") =>
  new Request(`http://test/api/my-scenarios${query}`, { method, headers: { cookie, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });

const DESC = "Küçük bir restoran zincirinin sahibine online sipariş yazılımımızı anlatacağım; fiyata çok takılıyor.";

let alice = "";
let bob = "";
beforeEach(async () => {
  process.env.CUSTOM_SCENARIOS_DIR = mkdtempSync(path.join(os.tmpdir(), "prova-kul-"));
  resetRateLimitsForTests();
  alice = await consentCookie();
  bob = await consentCookie();
});
afterEach(() => {
  delete process.env.CUSTOM_SCENARIOS_DIR;
});

async function create(cookie: string): Promise<Scenario> {
  const res = await POST(req("POST", cookie, { mode: "satis", gender: "erkek", difficulty: "endiseli", durationMin: 8, description: DESC }));
  expect(res.status).toBe(201);
  return ((await res.json()) as { scenario: Scenario }).scenario;
}

describe("kullanıcı senaryosu", () => {
  it("rıza yoksa üretilemez; kısa tarif 400", async () => {
    expect((await POST(req("POST", "", { mode: "satis", gender: "kadin", description: DESC }))).status).toBe(403);
    expect((await POST(req("POST", alice, { mode: "satis", gender: "kadin", description: "kısa" }))).status).toBe(400);
  });

  it("üretilir ve kaydedilir: kul- kimliği, sahibi bu cihaz; senaryo çalışır halde (karakter, ses, görsel)", async () => {
    const s = await create(alice);
    expect(s.id).toMatch(/^kul-[a-z0-9-]+-[a-z0-9]{8,}$/);
    expect(s.custom?.owner).toBe(viewerFromCookieHeader(alice).owner);
    expect(s.framework).toBe("SATIS");
    expect(s.character?.voice.provider).toBeTruthy();
    expect(getScenario(s.id)?.title).toBe(s.title);
  });

  it("yalnızca sahibine görünür: herkese açık listelerde yok; başka cihaz listeleyemez, açamaz, silemez", async () => {
    const s = await create(alice);
    expect(allScenarios().some((x) => x.id === s.id)).toBe(false);
    expect(scenariosByMode("satis").some((x) => x.id === s.id)).toBe(false);

    const mine = ((await (await GET(req("GET", alice))).json()) as { scenarios: Scenario[] }).scenarios;
    const theirs = ((await (await GET(req("GET", bob))).json()) as { scenarios: Scenario[] }).scenarios;
    expect(mine.map((x) => x.id)).toEqual([s.id]);
    expect(theirs).toEqual([]);

    expect(canUseScenario(s, viewerFromCookieHeader(alice).owner)).toBe(true);
    expect(canUseScenario(s, viewerFromCookieHeader(bob).owner)).toBe(false);
    expect(canUseScenario(s, null)).toBe(false);
    expect(canUseScenario(getScenario("satis-b2b-yazilim")!, null)).toBe(true);

    expect((await DELETE(req("DELETE", bob, undefined, `?id=${s.id}`))).status).toBe(404);
    // Eğitmen uç noktası da kullanıcı senaryosunu silemez ya da sahipsiz kopyasını yazamaz.
    expect((await instructorDELETE(new Request(`http://test/api/scenarios?id=${s.id}`, { method: "DELETE", headers: { cookie: INSTRUCTOR_COOKIE } }))).status).toBe(404);
    const hijack = await instructorPOST(new Request("http://test/api/scenarios", { method: "POST", headers: { cookie: INSTRUCTOR_COOKIE }, body: JSON.stringify({ scenario: { ...s, title: "Ele geçirildi" } }) }));
    expect(hijack.status).toBe(400);
    expect(getScenario(s.id)?.title).toBe(s.title);

    expect((await DELETE(req("DELETE", alice, undefined, `?id=${s.id}`))).status).toBe(200);
    expect(((await (await GET(req("GET", alice))).json()) as { scenarios: Scenario[] }).scenarios).toEqual([]);
    // Silinen senaryo eski karneler için bulunur, sahiplik kuralı sürer.
    expect(getScenario(s.id)?.custom?.owner).toBe(viewerFromCookieHeader(alice).owner);
  });
});

describe("kullanıcı senaryosu türleri", async () => {
  const { buildCharacterSystemPrompt } = await import("@/lib/prompts/character");
  const { buildSpikesEvaluatorPrompt } = await import("@/lib/prompts/evaluator-spikes");
  const { buildSalesEvaluatorPrompt } = await import("@/lib/prompts/evaluator-sales");
  const { buildScenarioPrompt } = await import("@/lib/agents/scenario");
  const { characterRole } = await import("@/lib/labels");
  const { interviewerOpening } = await import("@/lib/labels");
  const metrics = { measured: false, speakingTimeSec: 0, wpm: 0, longPauses: { count: 0, items: [] }, fillers: { total: 0, perMin: 0, byWord: {}, at: [] }, moodCurve: [] };
  const make = async (type: string, description: string) => {
    const res = await POST(req("POST", alice, { type, gender: "kadin", description }));
    expect(res.status, type).toBe(201);
    return ((await res.json()) as { scenario: Scenario }).scenario;
  };

  it("iş hayatı: SPIKES ama hastane dili yok; karakter, rol ve karne iş bağlamında", async () => {
    const s = await make("is", "Yöneticime projenin teslim tarihini iki hafta kaçıracağımızı söyleyeceğim; geçen ay da gecikme olmuştu.");
    expect(s).toMatchObject({ mode: "zor-konusma", framework: "SPIKES", context: "is" });
    expect(characterRole(s)).not.toMatch(/^hastanın/);
    expect(buildCharacterSystemPrompt(s)).toContain("iş hayatı iletişim provasında");
    expect(buildCharacterSystemPrompt(s)).not.toContain("hastane");
    expect(buildSpikesEvaluatorPrompt(s, metrics, [])).toContain("hastane konuşması değil");
    expect(buildScenarioPrompt({ mode: "zor-konusma", context: "is", gender: "kadin", description: "x".repeat(30) })).toContain("İş hayatında zor konuşma");
  });

  it("ikna/pazarlık: satış çerçevesi, karşı taraf rolü, karnede müzakere koçu", async () => {
    const s = await make("pazarlik", "Yöneticimle maaş zammı görüşmesi yapacağım; iki yıldır zam almadım, sorumluluklarım arttı.");
    expect(s).toMatchObject({ mode: "satis", framework: "SATIS", context: "pazarlik" });
    expect(buildCharacterSystemPrompt(s)).toContain("KARŞI TARAF");
    expect(buildSalesEvaluatorPrompt(s, metrics, [])).toContain("müzakere ve ikna koçu");
  });

  it("mülakat: tek mülakatçılı sahne senaryosu; açılışta kendini tanıtır; vaka ve prova sahibine açılır", async () => {
    const s = await make("mulakat", "Bir bankanın yazılım bölümünde yeni mezun pozisyonu için ilk mülakatım var, stajım yok.");
    expect(s).toMatchObject({ mode: "sahne", framework: "STAR", context: "mulakat" });
    expect(s.counterparts).toHaveLength(1);
    expect(s.followUps!.length).toBeGreaterThanOrEqual(3);
    const variant = getScenario(`${s.id}~kadin`)!;
    expect(variant.interviewer?.name).toBe(s.counterparts![0]!.name);
    expect(interviewerOpening(variant)).toContain(`Ben ${s.counterparts![0]!.name}`);
    expect(canUseScenario(variant, viewerFromCookieHeader(alice).owner)).toBe(true);
    expect(canUseScenario(variant, viewerFromCookieHeader(bob).owner)).toBe(false);
  });

  it("geçersiz tür 400", async () => {
    expect((await POST(req("POST", alice, { type: "yok", gender: "kadin", description: DESC }))).status).toBe(400);
  });
});

describe("mülakat açılışı", async () => {
  const { interviewerOpening } = await import("@/lib/labels");
  it("soru selamlamayla başlıyorsa ikinci kez selamlamaz", () => {
    const base = getScenario("sahne-tanit~kadin")!;
    const s = { ...base, question: "Merhaba, hoş geldiniz. Kendinizden bahseder misiniz?" };
    expect(interviewerOpening(s)).toBe("Merhaba, hoş geldiniz. Ben İrem Aksoy, insan kaynakları uzmanı. Kendinizden bahseder misiniz?");
  });
});
