import { describe, expect, it, vi } from "vitest";
import { EMOTIONS } from "@/lib/types";
import {
  applyFreyaTags, buildElevenLabsText, buildOpenAIInstructions, clipForEmotion, FREYA_SPOKEN_TAGS, FREYA_TAGS, providerHandlesEmotionAudio, stripAllTags,
} from "@/lib/tts/freya-tags";
import { appendWithOverlap, FreyaTurnAssembler, parseFreyaMessage } from "@/lib/stt/live/freya-turn";
import frames from "../fixtures/freya-ws-frames.json";

const hasFreyaTag = (s: string) => FREYA_TAGS.some((t) => s.includes(t));

describe("freya-tags", () => {
  it("her duygu için doğru etiket eklenir", () => {
    expect(applyFreyaTags("Merhaba.", "sakin")).toBe("Merhaba.");
    expect(applyFreyaTags("Merhaba.", "rahatlamis")).toBe("Merhaba.");
    expect(applyFreyaTags("Ne oldu?", "endiseli")).toBe("Ne oldu?");
    expect(applyFreyaTags("Anlamıyorum. Nasıl olur.", "uzgun")).toBe("Anlamıyorum… Nasıl olur…");
    expect(applyFreyaTags("Hayır. Olamaz.", "agliyor")).toBe("Hayır… Olamaz…");
    expect(applyFreyaTags("Ne?", "sokta")).toBe("Ne?");
    expect(applyFreyaTags("Ne. Nasıl yani.", "sokta")).toBe("Ne… Nasıl yani…");
    expect(applyFreyaTags("Bir dakika!", "ofkeli")).toBe("Bir dakika!");
  });

  it("sesli okunan etiketler ([pause] vb.) hiçbir duyguda kullanılmaz", () => {
    for (const emo of EMOTIONS) {
      const out = applyFreyaTags("Bir. İki. Üç.", emo);
      for (const tag of FREYA_SPOKEN_TAGS) expect(out).not.toContain(tag);
    }
  });

  it("yerel klipler tabloyla uyumlu", () => {
    expect(clipForEmotion("agliyor")).toBe("sob");
    expect(clipForEmotion("ofkeli")).toBe("angry_exhale");
    expect(clipForEmotion("sokta")).toBe("gasp");
    expect(clipForEmotion("sakin")).toBeNull();
  });

  it("ElevenLabs/OpenAI metnine Freya etiketi sızmaz", () => {
    for (const e of EMOTIONS) {
      const freyaText = applyFreyaTags("Babam nasıl. Söyleyin.", e);
      expect(hasFreyaTag(buildElevenLabsText(freyaText, e))).toBe(false);
      expect(hasFreyaTag(stripAllTags(freyaText))).toBe(false);
      expect(buildOpenAIInstructions(e).length).toBeGreaterThan(5);
    }
    expect(buildElevenLabsText("Hayır", "agliyor")).toBe("[crying] Hayır");
    expect(providerHandlesEmotionAudio("elevenlabs", "agliyor")).toBe(true);
    expect(providerHandlesEmotionAudio("freya", "agliyor")).toBe(false);
  });
});

describe("freya-ws tur birleştirme", () => {
  function setup(settleMs = 700) {
    vi.useFakeTimers();
    const turns: string[] = [];
    const a = new FreyaTurnAssembler(settleMs, (t) => turns.push(t));
    return { a, turns };
  }

  it('final "Babanızın" + partial "durumu kö" + final "durumu kötüleşti" → "Babanızın durumu kötüleşti"', () => {
    const { a, turns } = setup();
    a.speechStart();
    a.message({ type: "final", text: "Babanızın" });
    a.message({ type: "partial", text: "durumu kö" });
    a.message({ type: "final", text: "durumu kötüleşti" });
    a.speechEnd();
    vi.advanceTimersByTime(700);
    expect(turns).toEqual(["Babanızın durumu kötüleşti"]);
    vi.useRealTimers();
  });

  it("settle süresi içinde gelen final metne eklenir, sonraki gelmez", () => {
    const { a, turns } = setup();
    a.speechStart();
    a.message({ type: "final", text: "Size" });
    a.speechEnd();
    vi.advanceTimersByTime(400);
    a.message({ type: "final", text: "üzücü bir haber" });
    vi.advanceTimersByTime(300);
    a.message({ type: "final", text: "geç gelen" });
    expect(turns).toEqual(["Size üzücü bir haber"]);
    vi.useRealTimers();
  });

  it("son partial tur metnine eklenir; yeni turda tampon sıfırlanır", () => {
    const { a, turns } = setup();
    a.speechStart();
    a.message({ type: "final", text: "Merhaba" });
    a.message({ type: "partial", text: "oturalım mı" });
    a.speechEnd();
    vi.advanceTimersByTime(700);
    a.speechStart();
    a.message({ type: "final", text: "Ne anlatıldı" });
    a.speechEnd();
    vi.advanceTimersByTime(700);
    expect(turns).toEqual(["Merhaba oturalım mı", "Ne anlatıldı"]);
    vi.useRealTimers();
  });

  it("settle beklerken yeni konuşma başlarsa önceki tur hemen kapanır", () => {
    const { a, turns } = setup();
    a.speechStart();
    a.message({ type: "final", text: "Bir" });
    a.speechEnd();
    a.speechStart();
    expect(turns).toEqual(["Bir"]);
    vi.useRealTimers();
  });

  it("kayıtlı mesaj dizisi oynatılınca olay sırası korunur", () => {
    const parsed = frames.messages.map((m) => parseFreyaMessage(JSON.stringify(m)));
    expect(parsed.every(Boolean)).toBe(true);
    expect(parsed.map((m) => m!.type)).toEqual(frames.messages.map((m) => m.type));
    expect(parseFreyaMessage("bozuk")).toBeNull();
    expect(parseFreyaMessage('{"type":"bilinmeyen"}')).toBeNull();
  });

  it("örtüşme birleştirme", () => {
    expect(appendWithOverlap("Babanızın durumu", "durumu kötüleşti")).toBe("Babanızın durumu kötüleşti");
    expect(appendWithOverlap("", "Merhaba")).toBe("Merhaba");
    expect(appendWithOverlap("Merhaba", "")).toBe("Merhaba");
  });
});
