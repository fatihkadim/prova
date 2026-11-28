import { describe, expect, it } from "vitest";
import { dropReason, isCharacterEcho, isPromptEcho, shouldDropFinal } from "@/lib/stt/live/guard";
import { realtimeSessionConfig } from "@/lib/stt/live/realtime-config";

describe("canlı STT koruması", () => {
  it("ipucu prompt'unun geri dönmesi atılır (28 Kasım test kayıtlarındaki gibi)", () => {
    expect(isPromptEcho("Iıı, şey, yani, bu konuda, hani, aslında, ee, şimdi şöyle söyleyeyim, ıı, tamam mı.")).toBe(true);
    expect(isPromptEcho("Yani, bu konuda, aslında, şimdi şöyle söyleyeyim, tamam mı.")).toBe(true);
  });
  it("dolgu içeren gerçek cümle korunur", () => {
    expect(isPromptEcho("Iıı, şey, annenizin ameliyatı yarın sabah yapılacak.")).toBe(false);
    expect(isPromptEcho("Tamam mı.")).toBe(false); // kısa cevaplar silinmez
  });
  it("karakterin cümlesinin yankısı atılır, cevap korunur", () => {
    const last = "Bunu iki gündür söylüyorsunuz! Yeter artık, net tarih verin.";
    expect(isCharacterEcho("bunu iki gündür söylüyorsunuz yeter artık", last)).toBe(true);
    expect(isCharacterEcho("Haklısınız, size net bir tarih vereceğim.", last)).toBe(false);
    expect(isCharacterEcho("bunu iki gündür", null)).toBe(false);
  });
  it("karakter konuşurken kısa yankı parçaları da atılır, kullanıcının itirazı korunur", () => {
    const speaking = "Bunu iki gündür söylüyorsunuz! Annem hâlâ aç bekliyor, net bir saat verin artık.";
    expect(dropReason("annem hâlâ", speaking, true)).toBe("yanki");
    expect(dropReason("net bir saat verin", speaking, true)).toBe("yanki");
    expect(dropReason("annem hâlâ", speaking, false)).toBeNull(); // sessizlikte kısa cevap silinmez
    expect(dropReason("Lütfen sakin olun, cerrahı arıyorum.", speaking, true)).toBeNull();
  });
  it("boş metin atılır", () => {
    expect(shouldDropFinal("  ...  ", null)).toBe(true);
  });
  it("canlı transkripsiyona ipucu prompt'u gönderilmez", () => {
    const t = realtimeSessionConfig().session.audio.input.transcription as Record<string, unknown>;
    expect(t.prompt).toBeUndefined();
  });
});
