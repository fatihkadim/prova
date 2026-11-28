// INT-AJAN-6 — canlı koç: önce ücretsiz kurallar, sonra ajan; çoğu turda susar; konuşmayı bekletmez.
// Tek tek: npx vitest run --project int -t "INT-AJAN-6"
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { consentCookie } from "./viewer";
import { POST as coachPOST } from "@/app/api/coach/route";
import { setLLMProviderForTests, type LLMProvider, type LLMRequest } from "@/lib/llm/client";
import { ruleHint, runCoach } from "@/lib/agents/coach";
import { getScenario } from "@/lib/scenarios";
import type { DialogueLine } from "@/lib/types";

const zk = getScenario("zk-kritik-baba")!;
const satis = getScenario("satis-b2b-yazilim")!;
const sahne = getScenario("sahne-star")!;
const u = (text: string, t = 1000): DialogueLine => ({ speaker: "user", text, t });
const c = (text: string, emotion: DialogueLine["emotion"] = "endiseli", t = 2000): DialogueLine => ({ speaker: "character", text, t, emotion });
// Ajan uçları ücretli: açık rıza vermiş bir cihaz gibi istek atılır (lib/guard.ts paidGate).
let cookie = "";
beforeAll(async () => { cookie = await consentCookie(); });
const post = (body: unknown) => new Request("http://test/api/coach", { method: "POST", headers: { cookie }, body: JSON.stringify(body) });

function recorder(reply: string | (() => Promise<string>)) {
  const calls: LLMRequest[] = [];
  const p: LLMProvider & { calls: LLMRequest[] } = { name: "t", calls, async complete(r) { calls.push(r); return typeof reply === "string" ? reply : reply(); } };
  return p;
}

afterEach(() => {
  setLLMProviderForTests(null);
  delete process.env.AGENT_COACH;
});

describe("INT-AJAN-6 koç kuralları", () => {
  it("jargon (yalnızca Zor Konuşma), uzun konuşma, duyguya yanıt vermeme ve empati takdiri", () => {
    expect(ruleHint(zk, [u("Babanız entübe edildi.")])).toMatchObject({ kind: "jargon", tone: "uyari", source: "kural" });
    expect(ruleHint(satis, [u("Babanız entübe edildi.")])).toBeNull();
    expect(ruleHint(zk, [u("kelime ".repeat(75))])).toMatchObject({ kind: "acele" });
    expect(ruleHint(sahne, [u("kelime ".repeat(75))])).toBeNull(); // mülakatta uzun cevap normal
    expect(ruleHint(zk, [u("Merhaba"), c("Hayır… olamaz…", "agliyor"), u("Doktor saat beşte gelecek.")])).toMatchObject({ kind: "empati", tone: "ipucu" });
    expect(ruleHint(zk, [u("Merhaba"), c("Hayır… olamaz…", "agliyor"), u("Bunu duymak çok zor olmalı.")])).toMatchObject({ kind: "olumlu", tone: "tebrik" });
    expect(ruleHint(zk, [u("Merhaba, ben hemşire Ayşe."), c("Babam nasıl?", "endiseli"), u("Şöyle oturalım mı?")])).toBeNull();
    expect(ruleHint(zk, [c("Merhaba")])).toBeNull();
  });
});

describe("INT-AJAN-6 koç ajanı", () => {
  it("kural yakalarsa dil modeli hiç çağrılmaz", async () => {
    const p = recorder(JSON.stringify({ hint: "x", kind: "diger", tone: "ipucu" }));
    expect((await runCoach(zk, [u("Babanız entübe edildi.")], p))?.source).toBe("kural");
    expect(p.calls).toHaveLength(0);
  });

  it("ajan boş ipucu verirse susar; dolu ipucu kısaltılır ve kaynağı 'ajan' olur", async () => {
    const hist = [u("Merhaba, ben hemşire Ayşe."), c("Babam nasıl?")];
    expect(await runCoach(zk, hist, recorder(JSON.stringify({ hint: "", kind: "diger", tone: "ipucu" })))).toBeNull();
    const long = await runCoach(zk, hist, recorder(JSON.stringify({ hint: "Önce ne bildiğini sorun ".repeat(10), kind: "soru", tone: "ipucu" })));
    expect(long).toMatchObject({ kind: "soru", source: "ajan" });
    expect(long!.hint.length).toBeLessThanOrEqual(110);
  });

  it("kapalıyken (AGENT_COACH=0) yalnızca kurallar çalışır; zaman aşımında ve bozuk cevapta null", async () => {
    process.env.AGENT_COACH = "0";
    const never = recorder("{}");
    expect(await runCoach(zk, [u("Merhaba"), c("Babam nasıl?")], never)).toBeNull();
    expect((await runCoach(zk, [u("Babanız entübe edildi.")], never))?.kind).toBe("jargon");
    expect(never.calls).toHaveLength(0);
    delete process.env.AGENT_COACH;
    const hang: LLMProvider = { name: "h", complete: (_r, signal) => new Promise((_, rej) => signal?.addEventListener("abort", () => rej(new Error("abort")))) };
    const t0 = Date.now();
    expect(await runCoach(zk, [u("Merhaba"), c("Babam nasıl?")], hang)).toBeNull();
    expect(Date.now() - t0).toBeLessThan(8000); // 6 sn bütçe, tekrar denenmez
    expect(await runCoach(zk, [u("Merhaba"), c("Babam nasıl?")], recorder("bozuk"))).toBeNull();
  }, 15_000);
});

describe("INT-AJAN-6 /api/coach", () => {
  it("mock ajanla ipucu; kişisel veri maskelenir; geçersiz istek 400, bilinmeyen senaryo 404", async () => {
    const res = await coachPOST(post({ scenarioId: "zk-kritik-baba", history: [u("Merhaba"), c("Babam nasıl?"), u("Ne biliyorsunuz?"), c("Hiçbir şey.")] }));
    expect(res.status).toBe(200);
    expect(((await res.json()) as { hint: { source: string } | null }).hint?.source).toBe("ajan");

    const p = recorder(JSON.stringify({ hint: "", kind: "diger", tone: "ipucu" }));
    setLLMProviderForTests(p);
    await coachPOST(post({ scenarioId: "zk-kritik-baba", history: [u("Numaram 0532 123 45 67, arayın."), c("Peki.")] }));
    expect(p.calls[0]!.system).not.toContain("0532 123 45 67");

    expect((await coachPOST(post({ scenarioId: "zk-kritik-baba" }))).status).toBe(400);
    expect((await coachPOST(post({ scenarioId: "yok", history: [] }))).status).toBe(404);
    expect(((await (await coachPOST(post({ scenarioId: "zk-kritik-baba", history: [] }))).json()) as { hint: unknown }).hint).toBeNull();
  });
});
