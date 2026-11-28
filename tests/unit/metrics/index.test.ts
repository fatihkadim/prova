import { describe, expect, it } from "vitest";
import { computeMetrics } from "@/lib/metrics";
import { approxWordsFromDialogue } from "@/lib/metrics/approx";
import type { DialogueLine, TimelineEvent, WhisperWord } from "@/lib/types";
import fixture from "../../fixtures/whisper-zk-1.json";
import timelineFixture from "../../fixtures/timeline-zk-1.json";

const words = fixture.words as WhisperWord[];
const timeline = timelineFixture as TimelineEvent[];

describe("computeMetrics — whisper-zk-1 fixture (42 kelime, 2 dolgu, 1 uzun duraklama)", () => {
  const m = computeMetrics({ mode: "zor-konusma", inputMode: "voice", words, timeline, dialogue: [], characterTurns: [] });

  it("ölçüldü olarak işaretlenir", () => expect(m.measured).toBe(true));
  it("2 güçlü dolgu", () => {
    expect(m.fillers.total).toBe(2);
    expect(m.fillers.byWord).toEqual({ ııı: 1, şey: 1 });
  });
  it("1 uzun duraklama (2,5 sn)", () => {
    expect(m.longPauses.count).toBe(1);
    expect(m.longPauses.items[0]?.durSec).toBe(2.5);
  });
  it("konuşma süresi karakter turları hariç", () => {
    // turlar: 0.5–4.0, 8.0–10.5, 14.6–25.6, 32.0–33.3 → 3.5 + 2.5 + 11 + 1.3 = 18.3
    expect(m.speakingTimeSec).toBe(18.3);
    expect(m.wpm).toBe(Math.round(42 / (18.3 / 60)));
  });
  it("ağlama sonrası bekleme 3 sn, araya girme yok", () => {
    expect(m.silenceTolerance?.avgSec).toBe(3);
    expect(m.interruptions?.count).toBe(0);
  });
});

describe("computeMetrics — göz teması her senaryoda", () => {
  // Kullanıcı 0–4 sn konuşuyor; konuşma içindeki 3 örnekten 2'si kameraya bakıyor, konuşma dışındaki örnek sayılmaz.
  const gazeTimeline: TimelineEvent[] = [
    { t: 0, type: "user_speech_start" },
    { t: 1000, type: "gaze", atCamera: true },
    { t: 2000, type: "gaze", atCamera: true },
    { t: 3000, type: "gaze", atCamera: false },
    { t: 4000, type: "user_speech_end" },
    { t: 6000, type: "gaze", atCamera: false },
  ];
  for (const mode of ["zor-konusma", "sahne"] as const) {
    it(`${mode}: konuşurken kameraya bakma oranı hesaplanır`, () => {
      const m = computeMetrics({ mode, inputMode: "voice", words: [], timeline: gazeTimeline, dialogue: [], characterTurns: [] });
      expect(m.gaze).toEqual({ atCameraRatio: 0.67 });
    });
    it(`${mode}: kamera örneği yoksa gaze alanı yok`, () => {
      const m = computeMetrics({ mode, inputMode: "voice", words: [], timeline: [], dialogue: [], characterTurns: [] });
      expect(m.gaze).toBeUndefined();
    });
  }
});

describe("computeMetrics — yazılı mod", () => {
  it("zamana dayalı metrikler ölçülmez, dolgu ve jargon metinden sayılır", () => {
    const dialogue: DialogueLine[] = [
      { speaker: "user", text: "Iıı, babanızı entübe ettik.", t: 1000 },
      { speaker: "character", text: "Ne demek?", t: 2000, emotion: "ofkeli" },
    ];
    const m = computeMetrics({ mode: "zor-konusma", inputMode: "text", words: [], timeline: [], dialogue, characterTurns: [{ turn: 1, mood: 30, emotion: "ofkeli", t: 2000 }] });
    expect(m.measured).toBe(false);
    expect(m.wpm).toBe(0);
    expect(m.interruptions).toBeUndefined();
    expect(m.fillers.total).toBe(1);
    expect(m.jargon?.map((j) => j.term)).toEqual(["entübe"]);
    expect(m.moodCurve).toEqual([{ t: 2, mood: 30 }]);
  });
});

describe("approxWordsFromDialogue (whisper düşerse)", () => {
  it("kelimeleri satırdan önceki VAD aralığına dağıtır", () => {
    const tl: TimelineEvent[] = [{ t: 1000, type: "user_speech_start" }, { t: 3000, type: "user_speech_end" }];
    const out = approxWordsFromDialogue([{ speaker: "user", text: "bir iki üç dört", t: 3500 }], tl);
    expect(out).toHaveLength(4);
    expect(out[0]!.start).toBe(1);
    expect(out[3]!.end).toBeLessThanOrEqual(3);
  });
});
