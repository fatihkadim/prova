// INT-PIPE — bir provanın baştan sona bütün sunucu adımları, her senaryo için ayrı ayrı.
// Gerçek route handler'lar + mock sağlayıcılar + geçici oturum klasörü (tests/int/setup.ts).
// Tek tek: npx vitest run --project int -t "INT-PIPE zk-kritik-baba"
import { beforeAll, describe, expect, it } from "vitest";
import { POST as characterPOST } from "@/app/api/character/route";
import { POST as ttsPOST } from "@/app/api/tts/route";
import { POST as transcribePOST } from "@/app/api/transcribe/route";
import { POST as evaluatePOST } from "@/app/api/evaluate/route";
import { SEAL_HEADER } from "@/lib/privacy/seal";
import { GET as sessionsGET, PATCH as sessionsPATCH, POST as sessionsPOST } from "@/app/api/sessions/route";
import { computeMetrics } from "@/lib/metrics";
import { loadSessionOrDemo } from "@/lib/demo";
import { SCENARIOS, startMood } from "@/lib/scenarios";
import type { CharacterTurn, CharacterTurnLog, DialogueLine, Evaluation, Session, TimelineEvent, WhisperWord } from "@/lib/types";

import { consentCookie, INSTRUCTOR_COOKIE } from "./viewer";

/** Rıza vermiş test cihazının çerezi (kayıt ve okuma bu cihaz adına yapılır). */
let me = "";
beforeAll(async () => {
  me = await consentCookie();
});

const json = (url: string, body: unknown, method = "POST", cookie = me) =>
  new Request(`http://test${url}`, { method, headers: { "content-type": "application/json", cookie }, body: JSON.stringify(body) });
const get = (url: string, cookie = me) => new Request(`http://test${url}`, { headers: { cookie } });

const USER_LINES = [
  "Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı?",
  "Size şu ana kadar ne anlatıldı, merak ediyorum.",
  "Bunu duymak çok zor, biliyorum. Buradayım, acele etmeyelim.",
];

for (const scenario of SCENARIOS) {
  describe(`INT-PIPE ${scenario.id} (${scenario.mode}): karakter → ses → transkript → metrik → karne → kayıt → eğitmen`, () => {
    const dialogue: DialogueLine[] = [];
    const turns: CharacterTurnLog[] = [];
    const timeline: TimelineEvent[] = [];
    let words: WhisperWord[] = [];
    let evaluation: Evaluation;
    let seal = ""; // /api/evaluate'in mührü: kayıtta sunucu doğrular
    let saved: Session;

    it("1) /api/character her kullanıcı cümlesine geçerli bir tur döner; mood 0–100 ve ±25 sınırında", async () => {
      let mood = startMood(scenario);
      let t = 0;
      for (const [i, text] of USER_LINES.entries()) {
        timeline.push({ t, type: "user_speech_start" }, { t: t + 1000, type: "gaze", atCamera: i % 2 === 0 }, { t: t + 3000, type: "user_speech_end" });
        dialogue.push({ speaker: "user", text, t });
        const res = await characterPOST(json("/api/character", { scenarioId: scenario.id, history: dialogue.slice(0, -1), userText: text, prevMood: mood }));
        expect(res.status).toBe(200);
        const turn = (await res.json()) as CharacterTurn;
        expect(turn.text.length).toBeGreaterThan(0);
        expect(turn.mood).toBeGreaterThanOrEqual(0);
        expect(turn.mood).toBeLessThanOrEqual(100);
        expect(Math.abs(turn.mood - mood)).toBeLessThanOrEqual(25);
        if (scenario.mode === "sahne") expect(turn.emotion).toBe("sakin");
        mood = turn.mood;
        t += 4000;
        timeline.push({ t, type: "char_audio_start", turn: i + 1, emotion: turn.emotion }, { t: t + 2000, type: "char_audio_end", turn: i + 1, emotion: turn.emotion });
        dialogue.push({ speaker: "character", text: turn.text, t, emotion: turn.emotion });
        turns.push({ turn: i + 1, mood: turn.mood, emotion: turn.emotion, t });
        t += 3000;
      }
      expect(dialogue).toHaveLength(USER_LINES.length * 2);
    });

    it("2) /api/tts karakterin her cevabını sese çevirir", async () => {
      for (const line of dialogue.filter((d) => d.speaker === "character")) {
        const res = await ttsPOST(json("/api/tts", { scenarioId: scenario.id, text: line.text.slice(0, 600), emotion: line.emotion }));
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toMatch(/^audio\//);
        expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(44);
      }
    });

    it("3) /api/transcribe kaydı kelime zaman damgalarına çevirir", async () => {
      const f = new FormData();
      f.append("file", new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" }), "kayit.webm");
      // Tarayıcı gibi: çok parçalı gövde Content-Length ile gider (uç, boyutu bildirilmeyen sesi 411 ile reddeder).
      const draft = new Request("http://test", { method: "POST", body: f });
      const buf = await draft.arrayBuffer();
      const res = await transcribePOST(new Request("http://test/api/transcribe", {
        method: "POST",
        headers: { cookie: me, "content-type": draft.headers.get("content-type")!, "content-length": String(buf.byteLength) },
        body: buf,
      }));
      expect(res.status).toBe(200);
      words = ((await res.json()) as { words: WhisperWord[] }).words;
      expect(words.length).toBeGreaterThan(0);
      for (const w of words) expect(w.end).toBeGreaterThanOrEqual(w.start);
    });

    it("4) metrikler hesaplanır: ölçüldü, duygu eğrisi, göz teması; moda özgü alanlar", () => {
      const m = computeMetrics({ mode: scenario.mode, inputMode: "voice", words, timeline, dialogue, characterTurns: turns });
      expect(m.measured).toBe(true);
      expect(m.moodCurve.length).toBeGreaterThan(0);
      // 3 konuşma × 1 örnek; 1. ve 3. kameraya bakıyor
      expect(m.gaze).toEqual({ atCameraRatio: 0.67 });
      if (scenario.mode === "zor-konusma") {
        expect(m.interruptions).toBeDefined();
        expect(m.silenceTolerance).toBeDefined();
        expect(m.jargon).toBeDefined();
      } else if (scenario.mode === "satis") {
        expect(m.interruptions).toBeDefined(); // müşterinin sözünü kesmek sayılır
        expect(m.jargon).toBeUndefined(); // tıbbi jargon listesi satışta geçerli değil
        expect(m.monotony).toBeUndefined();
      } else {
        expect(m.interruptions).toBeUndefined();
      }
      (globalThis as Record<string, unknown>)[`metrics-${scenario.id}`] = m;
    });

    it("5) /api/evaluate senaryonun çerçevesinde (SPIKES / SATIS / STAR / SUNUM) karne üretir; kanıtlar diyalogdan", async () => {
      const metrics = (globalThis as Record<string, unknown>)[`metrics-${scenario.id}`];
      const res = await evaluatePOST(json("/api/evaluate", { scenarioId: scenario.id, dialogue, metrics }));
      expect(res.status).toBe(200);
      seal = res.headers.get(SEAL_HEADER) ?? "";
      expect(seal).not.toBe("");
      evaluation = (await res.json()) as Evaluation;
      expect(evaluation.framework).toBe(scenario.framework);
      if (scenario.framework === "SPIKES") expect(evaluation.spikes).toHaveLength(6);
      if (scenario.framework === "SATIS") expect(evaluation.sales).toHaveLength(5);
      const userText = dialogue.filter((d) => d.speaker === "user").map((d) => d.text).join(" ");
      const found = [...(evaluation.spikes ?? []), ...(evaluation.sales ?? []), ...(evaluation.star ?? [])].flatMap((s) => s.evidence).filter((e) => e.evidenceFound);
      for (const e of found) expect(userText).toContain(e.quote.replace(/[.!?]$/, ""));
    });

    it("6) /api/sessions oturumu kaydeder; geri okununca her şey aynı (göz teması dahil)", async () => {
      const metrics = (globalThis as Record<string, unknown>)[`metrics-${scenario.id}`];
      const res = await sessionsPOST(json("/api/sessions", { scenarioId: scenario.id, inputMode: "voice", dialogue, words, timeline, metrics, evaluation, seal }));
      expect(res.status).toBe(201);
      saved = (await res.json()) as Session;
      expect(saved.mode).toBe(scenario.mode);
      const got = (await (await sessionsGET(get(`/api/sessions?id=${saved.id}`))).json()) as Session;
      expect(got.dialogue).toEqual(dialogue);
      expect(got.metrics.gaze).toEqual({ atCameraRatio: 0.67 });
      expect(got.evaluation.framework).toBe(scenario.framework);
      const list = (await (await sessionsGET(get("/api/sessions"))).json()) as { id: string; approved: boolean }[];
      expect(list.find((s) => s.id === saved.id)?.approved).toBe(false);
    });

    it("7) eğitmen onayı ve düzeltmesi kaydedilir; karne sayfasının okuduğu kaynak güncel", async () => {
      const res = await sessionsPATCH(json("/api/sessions", { id: saved.id, instructor: { approved: true, edits: { summary: "Eğitmen notu" }, note: "iyi" } }, "PATCH", INSTRUCTOR_COOKIE));
      expect(res.status).toBe(200);
      const fromPage = await loadSessionOrDemo(saved.id);
      expect(fromPage?.instructor?.approved).toBe(true);
      expect(fromPage?.instructor?.edits.summary).toBe("Eğitmen notu");
      const list = (await (await sessionsGET(get("/api/sessions"))).json()) as { id: string; approved: boolean }[];
      expect(list.find((s) => s.id === saved.id)?.approved).toBe(true);
    });
  });
}

describe("INT-PIPE yazılı mod: zamana dayalı metrikler ölçülmez, karne yine üretilir ve kaydedilir", () => {
  it("zk-kritik-baba yazılı oturum", async () => {
    const dialogue: DialogueLine[] = [{ speaker: "user", text: USER_LINES[0]!, t: 0 }];
    const turn = (await (await characterPOST(json("/api/character", { scenarioId: "zk-kritik-baba", history: [], userText: USER_LINES[0], prevMood: 45 }))).json()) as CharacterTurn;
    dialogue.push({ speaker: "character", text: turn.text, t: 1, emotion: turn.emotion });
    const metrics = computeMetrics({ mode: "zor-konusma", inputMode: "text", words: [], timeline: [], dialogue, characterTurns: [{ turn: 1, mood: turn.mood, emotion: turn.emotion, t: 1 }] });
    expect(metrics.measured).toBe(false);
    expect(metrics.gaze).toBeUndefined();
    const evRes = await evaluatePOST(json("/api/evaluate", { scenarioId: "zk-kritik-baba", dialogue, metrics }));
    const seal = evRes.headers.get(SEAL_HEADER);
    const evaluation = await evRes.json();
    const res = await sessionsPOST(json("/api/sessions", { scenarioId: "zk-kritik-baba", inputMode: "text", dialogue, metrics, evaluation, seal }));
    expect(res.status).toBe(201);
    expect(((await res.json()) as Session).inputMode).toBe("text");
  });
});
