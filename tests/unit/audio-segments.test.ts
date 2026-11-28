import { describe, expect, it } from "vitest";
import { userSegments } from "@/lib/audio/segments";
import type { DialogueLine } from "@/lib/types";

const dialogue: DialogueLine[] = [
  { speaker: "character", text: "Babam nasıl?", t: 0 },
  { speaker: "user", text: "Merhaba, ben hemşireniz.", t: 6000 },
  { speaker: "character", text: "Ne oldu?", t: 7000 },
  { speaker: "user", text: "Durumu ciddi.", t: 15000 },
];

describe("userSegments", () => {
  it("karakter satırlarına null, kullanıcı satırlarına kelimelere daraltılmış aralık verir", () => {
    const words = [
      { word: "Merhaba", start: 3.0, end: 3.5 },
      { word: "hemşireniz", start: 4.0, end: 5.2 },
      { word: "Durumu", start: 11.0, end: 11.6 },
      { word: "ciddi", start: 11.7, end: 12.4 },
    ];
    const segs = userSegments(dialogue, words);
    expect(segs[0]).toBeNull();
    expect(segs[2]).toBeNull();
    expect(segs[1]!.start).toBeCloseTo(2.7);
    expect(segs[1]!.end).toBeCloseTo(5.5);
    expect(segs[3]!.start).toBeCloseTo(10.7);
    expect(segs[3]!.end).toBeCloseTo(12.7);
  });

  it("kelime yoksa önceki satırdan bu satıra kadar olan aralığı kullanır", () => {
    const segs = userSegments(dialogue, []);
    expect(segs[1]).toEqual({ start: 0, end: 6.3 });
    expect(segs[3]!.start).toBe(7);
  });
});
