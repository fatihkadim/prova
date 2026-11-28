import { describe, expect, it } from "vitest";
import { computeGaze } from "@/lib/metrics/gaze";
import { computeMoodCurve } from "@/lib/metrics/mood";
import type { TimelineEvent } from "@/lib/types";
import { charTurn, userSpeech } from "../../helpers";

const gaze = (flags: boolean[], startMs: number): TimelineEvent[] =>
  flags.map((atCamera, i) => ({ t: startMs + i * 100, type: "gaze", atCamera }));

describe("computeGaze", () => {
  it("10 örnekten 7'si true → 0,7", () => {
    const flags = [true, true, true, true, true, true, true, false, false, false];
    expect(computeGaze([...userSpeech(0, 2000), ...gaze(flags, 0)])).toEqual({ atCameraRatio: 0.7 });
  });
  it("kullanıcı konuşmuyorken alınan örnekler sayılmaz", () => {
    const tl = [...userSpeech(0, 1000), ...gaze(Array(10).fill(true), 0), ...gaze(Array(10).fill(false), 3000)];
    expect(computeGaze(tl)).toEqual({ atCameraRatio: 1 });
  });
  it("örnek yok → undefined", () => {
    expect(computeGaze(userSpeech(0, 1000))).toBeUndefined();
  });
});

describe("computeMoodCurve", () => {
  it("mood değerleri char_audio_start zamanlarına eşleşir", () => {
    const tl = [...charTurn(1, 4800, 7500), ...charTurn(2, 11_000, 14_000, "agliyor")];
    const curve = computeMoodCurve(
      [{ turn: 1, mood: 45, emotion: "endiseli", t: 4500 }, { turn: 2, mood: 20, emotion: "agliyor", t: 10_800 }],
      tl,
    );
    expect(curve).toEqual([{ t: 4.8, mood: 45 }, { t: 11, mood: 20 }]);
  });
  it("ses yoksa turun kendi zamanı kullanılır", () => {
    expect(computeMoodCurve([{ turn: 1, mood: 60, emotion: "sakin", t: 2000 }], [])).toEqual([{ t: 2, mood: 60 }]);
  });
});
