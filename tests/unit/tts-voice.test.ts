import { afterEach, describe, expect, it, vi } from "vitest";
import { providerOrder, resolveVoice } from "@/lib/tts";
import { getScenario, SCENARIOS } from "@/lib/scenarios";
import { serverConfig } from "@/lib/config";

afterEach(() => vi.unstubAllEnvs());

describe("karşı kişi seçenekleri", () => {
  it("her senaryoda iki seçenek; ikisi de ElevenLabs (Türkçe kütüphane sesi), Freya yedekli", () => {
    for (const s of SCENARIOS) {
      const ids = s.counterparts?.map((o) => o.id);
      expect(ids, s.id).toEqual(["kadin", "erkek"]);
      const [k, e] = s.counterparts!;
      expect(k!.voice.provider, s.id).toBe("elevenlabs");
      expect(e!.voice.provider, s.id).toBe("elevenlabs");
      expect(k!.voice.fallbackFreyaVoiceId, s.id).toBeTruthy();
      expect(e!.voice.fallbackFreyaVoiceId, s.id).toBeTruthy();
    }
  });

  it("seçim senaryo kimliğine eklenir; kimlik, ad, akrabalık ve vaka özeti değişir", () => {
    const erkek = getScenario("zk-kritik-baba~erkek")!;
    expect(erkek.id).toBe("zk-kritik-baba~erkek");
    expect(erkek.baseId).toBe("zk-kritik-baba");
    expect(erkek.character).toMatchObject({ name: "Emre", age: 36, relation: "oğlu", avatar: "emre" });
    expect(erkek.brief).toContain("Oğlu Emre");
    expect(erkek.character!.hiddenInfo).toEqual(getScenario("zk-kritik-baba")!.character!.hiddenInfo);
    expect(getScenario("zk-kritik-baba~kadin")!.character!.name).toBe("Elif");
    expect(getScenario("zk-kritik-baba")!.character!.name).toBe("Elif"); // eski kayıtlar
    expect(getScenario("zk-kritik-baba~yok")).toBeUndefined();
    expect(getScenario("sahne-star~kadin")!.interviewer).toMatchObject({ name: "Zeynep Yıldız", title: "İşe Alım Müdürü", avatar: "mulakatci-kadin" });
    expect(getScenario("sahne-tanit~erkek")!.interviewer).toMatchObject({ name: "Murat Kaya", title: "İnsan Kaynakları Uzmanı", avatar: "mulakatci" });
  });
});

describe("resolveVoice", () => {
  it("kadın seçenek: ElevenLabs önce, Freya kadın sesi yedekte", () => {
    vi.stubEnv("TTS_PROVIDER", "freya");
    const r = resolveVoice(getScenario("zk-kritik-baba~kadin"));
    expect(r.preferred).toBe("elevenlabs");
    expect(r.voiceByProvider.elevenlabs).toBe("aEJD8mYP0nuof1XHShVY");
    expect(r.voiceByProvider.freya).toBe("leyla");
  });

  it("erkek seçenek: ElevenLabs önce, Freya erkek sesi yedekte", () => {
    vi.stubEnv("TTS_PROVIDER", "freya");
    const r = resolveVoice(getScenario("zk-ofkeli-ogul~erkek"));
    expect(r.preferred).toBe("elevenlabs");
    expect(r.voiceByProvider.freya).toBe("mustafa");
    expect(r.voiceByProvider.elevenlabs).toBeTruthy();
    expect(providerOrder(r.preferred)).toEqual(["elevenlabs", "freya", "openai"]);
  });

  it("Sahne'de mülakatçı sesi seçenekten gelir", () => {
    vi.stubEnv("TTS_PROVIDER", "freya");
    expect(resolveVoice(getScenario("sahne-tanit~kadin")).voiceByProvider.elevenlabs).toBe("mBUB5zYuPwfVE6DTcEjf");
    expect(resolveVoice(getScenario("sahne-tanit~erkek")).preferred).toBe("elevenlabs");
  });

  it("ana ses düşerse karakter aynı cinsiyette yedek sesle konuşur (her sağlayıcıda)", () => {
    vi.stubEnv("TTS_PROVIDER", "freya");
    for (const s of SCENARIOS) {
      for (const o of s.counterparts!) {
        const r = resolveVoice(getScenario(`${s.id}~${o.id}`));
        expect(Object.keys(r.voiceByProvider).sort(), `${s.id}~${o.id}`).toEqual(["elevenlabs", "freya", "openai"]);
        expect(r.voiceByProvider.openai, `${s.id}~${o.id}`).toBe(o.id === "kadin" ? "coral" : "onyx");
      }
    }
  });

  it("ELEVENLABS_VOICE_<AD> erkek karakterin sesini yerelde değiştirir", () => {
    vi.stubEnv("TTS_PROVIDER", "freya");
    vi.stubEnv("ELEVENLABS_VOICE_EMRE", "ozel-ses");
    expect(resolveVoice(getScenario("zk-kritik-baba~erkek")).voiceByProvider.elevenlabs).toBe("ozel-ses");
  });

  it("Türkçe karakterli ad ortam değişkeni adına çevrilir", () => {
    vi.stubEnv("ELEVENLABS_VOICE_CAGRI", "cagri-ses");
    expect(serverConfig.elevenlabsVoiceOverride("Çağrı")).toBe("cagri-ses");
  });

  it("mock seçiliyse her zaman mock", () => {
    vi.stubEnv("TTS_PROVIDER", "mock");
    expect(resolveVoice(getScenario("zk-kritik-baba~erkek")).preferred).toBe("mock");
  });
});

describe("mülakatçının açılışı", () => {
  it("kendini adı ve unvanıyla tanıtır, sonra ilk soruyu sorar", async () => {
    const { interviewerOpening } = await import("@/lib/labels");
    expect(interviewerOpening(getScenario("sahne-tanit~kadin")!)).toBe(
      "Merhaba, hoş geldiniz. Ben İrem Aksoy, insan kaynakları uzmanı. Kendinizden kısaca bahseder misiniz?",
    );
    // Seçim yapılmamış eski kimlik: yalnızca soru.
    expect(interviewerOpening(getScenario("sahne-tanit")!)).toBe("Kendinizden kısaca bahseder misiniz?");
  });
});
