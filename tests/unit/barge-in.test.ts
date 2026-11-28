// Doğal araya girme: karakter sesi kısılır → bekletilir → durur ya da (yankıysa) devam eder.
// Karakterin bir sonraki cevabı sözünün kesildiğini bilir.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CharacterPlayer } from "@/lib/audio/player";
import { buildCharacterSystemPrompt, historyToMessages, withInterruptMark, INTERRUPT_MARK } from "@/lib/prompts/character";
import { getScenario } from "@/lib/scenarios";
import type { DialogueLine } from "@/lib/types";

class FakeAudio extends EventTarget {
  static last: FakeAudio | null = null;
  volume = 1;
  paused = true;
  constructor(public src: string) {
    super();
    FakeAudio.last = this;
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

describe("CharacterPlayer araya girme", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("Audio", FakeAudio);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const hooks = { onStart: () => {}, onEnd: () => {} };

  it("duck sesi kısar, hold durdurur, resume kaldığı yerden normal seste sürdürür", async () => {
    const p = new CharacterPlayer(hooks);
    const done = p.playTurn(1, "uzgun", null, "blob:ses");
    await vi.advanceTimersByTimeAsync(0);
    const a = FakeAudio.last!;
    p.duck();
    await vi.advanceTimersByTimeAsync(300);
    expect(a.volume).toBeCloseTo(0.15);
    expect(a.paused).toBe(false);
    p.hold();
    await vi.advanceTimersByTimeAsync(300);
    expect(a.paused).toBe(true);
    expect(p.isPlaying).toBe(true); // tur bitmedi, karar bekleniyor
    p.resume();
    await vi.advanceTimersByTimeAsync(300);
    expect(a.paused).toBe(false);
    expect(a.volume).toBeCloseTo(1);
    a.dispatchEvent(new Event("ended"));
    await expect(done).resolves.toBe(true);
  });

  it("bargeIn bekletilen sesi de bitirir; sonra resume sesi geri açmaz", async () => {
    const p = new CharacterPlayer(hooks);
    const done = p.playTurn(1, "sakin", null, "blob:ses");
    await vi.advanceTimersByTimeAsync(0);
    const a = FakeAudio.last!;
    p.hold();
    await vi.advanceTimersByTimeAsync(300);
    p.bargeIn();
    await vi.advanceTimersByTimeAsync(300);
    await done;
    expect(p.isPlaying).toBe(false);
    p.resume();
    expect(a.paused).toBe(true);
  });
});

describe("sözü kesilen karakter", () => {
  const lines: DialogueLine[] = [
    { speaker: "user", text: "Merhaba", t: 0 },
    { speaker: "character", text: "Babam nasıl, sabah iyiydi ama…", t: 1000, interrupted: true },
    { speaker: "user", text: "Bir dakika, anlatacağım.", t: 2000 },
  ];

  it("araya girilen satırdan sonraki kullanıcı mesajı işaretlenir, diğerleri işaretlenmez", () => {
    const msgs = historyToMessages(lines);
    expect(msgs[0]?.content).toBe("Merhaba");
    expect(msgs[2]?.content).toBe(`${INTERRUPT_MARK} Bir dakika, anlatacağım.`);
    expect(withInterruptMark("Tamam", { ...lines[1]!, interrupted: false })).toBe("Tamam");
  });

  it("karakter promptu hazır ses/sahne yönergesi istemez ve araya girme işaretini açıklar", () => {
    const prompt = buildCharacterSystemPrompt(getScenario("zk-kritik-baba")!);
    expect(prompt).toContain(INTERRUPT_MARK);
    expect(prompt).toContain('"clip": null');
    expect(prompt).not.toMatch(/"sob"|"gasp"|"sigh_heavy"/);
  });
});
