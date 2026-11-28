import { describe, expect, it } from "vitest";
import {
  analyzeSignal, checkCompleteness, checkSignal, checkTranscript, checkWavFormat, countFillers, decodeTranscript,
  parseFileName, pcm16Samples, readWavInfo,
} from "@/scripts/audio-set/check";
import { AUDIO_BASES, AUDIO_SET } from "@/scripts/audio-set/texts";
import { ffmpegArgs, normalizeRecordingStem } from "@/scripts/audio-set/convert";
import { encodeWav } from "@/lib/audio/wav";
import { sine } from "../helpers";

const SR = 16000;

/** Ses/sessizlik bölümlerinden 16 kHz sinyal. */
function signal(parts: { voiced: boolean; sec: number; amp?: number }[]): Float32Array {
  const chunks = parts.map((p) => (p.voiced ? sine(220, SR, p.sec, p.amp ?? 0.3) : new Float32Array(Math.round(SR * p.sec))));
  const out = new Float32Array(chunks.reduce((a, c) => a + c.length, 0));
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
const toPcm = (f: Float32Array) => Int16Array.from(f, (s) => Math.round(s * 32767));
const levels = (issues: { level: string }[]) => issues.map((i) => i.level);

describe("parseFileName", () => {
  it("geçerli ad", () => {
    expect(parseFileName("fillers-heavy_fatih.wav")).toEqual({ kind: "case", base: "fillers-heavy", person: "fatih", ext: "wav" });
    expect(parseFileName("zk-demo_ayse.txt")).toMatchObject({ kind: "case", base: "zk-demo", ext: "txt" });
  });
  it("E2E kopyası ve ilgisiz dosyalar", () => {
    expect(parseFileName("zk-demo.wav")).toEqual({ kind: "e2e" });
    expect(parseFileName("notlar.docx")).toEqual({ kind: "other" });
  });
  it.each([
    ["fillers-heavy_ayşe.wav", "Türkçe karakter"],
    ["Fillers-heavy_fatih.wav", "küçük harf"],
    ["fillers heavy_fatih.wav", "boşluk"],
    ["fillers-heavy_fatih_2.wav", "tek alt çizgi"],
    ["filler-heavy_fatih.wav", "bilinmeyen kayıt"],
    ["fillers-heavy.wav", "tek alt çizgi"],
    ["fillers-heavy_fatih.WAV", "küçük harf"],
  ])("%s → %s", (file, reason) => {
    const p = parseFileName(file);
    expect(p.kind).toBe("invalid");
    expect(p.kind === "invalid" && p.reason).toContain(reason);
  });
});

describe("WAV biçimi", () => {
  it("16 kHz mono 16 bit → hata yok, süre doğru", () => {
    const bytes = encodeWav(toPcm(signal([{ voiced: true, sec: 2 }])), SR);
    const info = readWavInfo(bytes);
    expect(info).toMatchObject({ format: 1, channels: 1, sampleRate: 16000, bits: 16 });
    expect(info.durationSec).toBeCloseTo(2);
    expect(checkWavFormat(info)).toEqual([]);
    expect(pcm16Samples(bytes, info).length).toBe(32000);
  });
  it("44,1 kHz stereo float → üç hata", () => {
    const issues = checkWavFormat({ format: 3, channels: 2, sampleRate: 44100, bits: 32, dataOffset: 44, dataBytes: 0, durationSec: 0 });
    expect(issues.map((i) => i.msg).join(" ")).toMatch(/16-bit PCM.*Mono.*16000 Hz.*16 bit/s);
  });
  it("WAV olmayan dosya (ör. m4a yeniden adlandırılmış) reddedilir", () => {
    expect(() => readWavInfo(new TextEncoder().encode("ftypM4A blablabla"))).toThrow(/WAV değil/);
  });
  it("araya giren LIST bölümü atlanır (Audacity meta verisi)", () => {
    const base = encodeWav(Int16Array.from([1, 2, 3, 4]), SR);
    const list = new Uint8Array([...new TextEncoder().encode("LIST"), 4, 0, 0, 0, 0x49, 0x4e, 0x46, 0x4f]);
    const bytes = new Uint8Array([...base.subarray(0, 36), ...list, ...base.subarray(36)]);
    expect(readWavInfo(bytes).dataBytes).toBe(8);
  });
});

describe("sinyal analizi", () => {
  it("baş/son sessizlik ve iç sessizlikler ölçülür", () => {
    const a = analyzeSignal(signal([
      { voiced: false, sec: 1 }, { voiced: true, sec: 2 }, { voiced: false, sec: 3 }, { voiced: true, sec: 2 },
      { voiced: false, sec: 3.2 }, { voiced: true, sec: 2 }, { voiced: false, sec: 0.5 }, { voiced: true, sec: 1 }, { voiced: false, sec: 1 },
    ]), SR);
    expect(a.leadingSilenceSec).toBeCloseTo(1, 1);
    expect(a.trailingSilenceSec).toBeCloseTo(1, 1);
    expect(a.innerSilencesSec).toEqual([3, 3.2]);
  });

  it("long-pauses: 3 uzun susma yoksa uyarı, varsa yok", () => {
    const two = analyzeSignal(signal([
      { voiced: false, sec: 1 }, { voiced: true, sec: 3 }, { voiced: false, sec: 3 }, { voiced: true, sec: 3 },
      { voiced: false, sec: 3 }, { voiced: true, sec: 3 }, { voiced: false, sec: 1 },
    ]), SR);
    expect(checkSignal("long-pauses", two).map((i) => i.msg).join()).toContain("2 sessizlik");
    const three = analyzeSignal(signal([
      { voiced: false, sec: 1 }, { voiced: true, sec: 3 }, { voiced: false, sec: 3 }, { voiced: true, sec: 3 },
      { voiced: false, sec: 3 }, { voiced: true, sec: 3 }, { voiced: false, sec: 3 }, { voiced: true, sec: 3 }, { voiced: false, sec: 1 },
    ]), SR);
    expect(checkSignal("long-pauses", three)).toEqual([]);
  });

  it("kesik başlangıç, kırpılma, kısık ses ve süre uyarıları", () => {
    const cut = analyzeSignal(signal([{ voiced: true, sec: 8, amp: 1 }, { voiced: false, sec: 1 }]), SR);
    const msgs = checkSignal("clean-short", cut).map((i) => i.msg).join(" | ");
    expect(msgs).toContain("başı kesik");
    expect(msgs).toContain("kırpılmış");
    const quiet = analyzeSignal(signal([{ voiced: false, sec: 1 }, { voiced: true, sec: 8, amp: 0.03 }, { voiced: false, sec: 1 }]), SR);
    expect(checkSignal("clean-short", quiet).map((i) => i.msg).join()).toContain("kısık");
    const long = analyzeSignal(signal([{ voiced: false, sec: 1 }, { voiced: true, sec: 20 }, { voiced: false, sec: 1 }]), SR);
    expect(checkSignal("fast", long).map((i) => i.msg).join()).toContain("süre 22.0 sn");
  });

  it("tamamen sessiz kayıt → hata", () => {
    expect(levels(checkSignal("jargon", analyzeSignal(new Float32Array(SR * 5), SR)))).toEqual(["error"]);
  });
});

describe("transkript", () => {
  it("Ek B metninin kendisi her kayıt için temiz geçer", () => {
    for (const b of AUDIO_BASES) expect(checkTranscript(b, AUDIO_SET[b].text), b).toEqual([]);
  });
  it("dolgu sayımı: Iıı → ııı", () => {
    expect(countFillers(AUDIO_SET["fillers-heavy"].text)).toEqual({ ııı: 3, şey: 2, yani: 2, hani: 1, eee: 1 });
  });
  it("farklı dolgu yazımı uyarılır", () => {
    const msgs = checkTranscript("fillers-heavy", AUDIO_SET["fillers-heavy"].text.replace("Eee", "Eeeh").replace(", ııı, nefes", ", ıııı, nefes")).map((i) => i.msg).join();
    expect(msgs).toContain('"eeeh"');
    expect(msgs).toContain('"ıııı"');
  });
  it("dolgular yazılmamışsa uyarı", () => {
    const plain = "Babanızın durumu hakkında biraz konuşmamız gerekiyor. Dün akşam nefes almakta zorlanmaya başladı. Aslında biz de beklemiyorduk. Şimdi doktorumuz sizinle görüşecek.";
    expect(checkTranscript("noisy", plain).map((i) => i.msg).join()).toContain("dolgu kelimesi");
  });
  it("sessizlik notu ve yanlış metin uyarılır, boş metin hata", () => {
    expect(checkTranscript("long-pauses", `${AUDIO_SET["long-pauses"].text} (3 sn)`).map((i) => i.msg).join()).toContain("parantez");
    expect(checkTranscript("jargon", AUDIO_SET.fast.text).map((i) => i.msg).join()).toContain("Ek B metninden");
    expect(levels(checkTranscript("jargon", ""))).toEqual(["error"]);
  });
  it("UTF-8 olmayan (Windows-1254) dosya hata; BOM sorun değil", () => {
    expect(levels(decodeTranscript(new Uint8Array([0x62, 0x61, 0xfd])).issues)).toEqual(["error"]); // "ba" + ı (cp1254)
    const bom = decodeTranscript(new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("şey")]));
    expect(bom).toEqual({ text: "şey", issues: [] });
  });
});

describe("bütünlük", () => {
  it("eksik wav/txt ve az kişi raporlanır", () => {
    const files = AUDIO_BASES.flatMap((b) => [{ base: b, person: "fatih", ext: "wav" as const }, { base: b, person: "fatih", ext: "txt" as const }]);
    files.pop(); // noisy_fatih.txt
    files.push({ base: "jargon", person: "ayse", ext: "wav" });
    const { people, issues } = checkCompleteness(files, AUDIO_BASES);
    expect(people).toEqual(["ayse", "fatih"]);
    const msgs = issues.map((i) => i.msg);
    expect(msgs).toContain("fatih: noisy_fatih.txt yok (.wav var)");
    expect(msgs).toContain("ayse: jargon_ayse.txt yok (.wav var)");
    expect(msgs).toContain("ayse: clean-short kaydı yok");
    expect(msgs.at(-1)).toContain("2 kişi");
  });
});

describe("şey: dolgu mu isim mi", () => {
  it("\"bir şey\" / \"her şey\" sayılmaz, tek başına şey sayılır", () => {
    expect(countFillers("Size söylemem gereken bir şey var, her şey yolunda.")).toEqual({});
    expect(countFillers("Şey, babanız, şey, yoğun bakımda.")).toEqual({ şey: 2 });
  });
});

it("boş klasör → hata", () => {
  expect(checkCompleteness([], AUDIO_BASES).issues).toEqual([{ level: "error", msg: expect.stringContaining("hiç kayıt") }]);
});

describe("telefon kaydı adı → ses seti adı", () => {
  it.each([
    ["Fillers heavy Ayşe", "fillers-heavy_ayse"],
    ["fillers-heavy_fatih", "fillers-heavy_fatih"],
    ["  Long pauses  ŞÜKRÜ ", "long-pauses_sukru"],
    ["ZK-DEMO İREM", "zk-demo_irem"],
    ["Clean_short_Işıl", "clean-short_isil"],
    ["zk demo", "zk-demo"],
    ["noisy-fatih.m4a", "noisy_fatih"], // "noisy-fatih.m4a.mp4" paylaşım adı
    ["long-pauses-fatih.M4A", "long-pauses_fatih"],
  ])("%s → %s", (raw, stem) => {
    expect(normalizeRecordingStem(raw)).toEqual({ ok: true, stem });
  });
  it("tanınmayan kayıt ve iki kelimelik kişi adı reddedilir", () => {
    expect(normalizeRecordingStem("Yeni Kayıt 3")).toMatchObject({ ok: false, reason: expect.stringContaining("tanınmadı") });
    expect(normalizeRecordingStem("noisy ayse 2")).toMatchObject({ ok: false, reason: expect.stringContaining("tek kelime") });
  });
  it("normalleştirilen ad kontrol script'inden geçer", () => {
    const r = normalizeRecordingStem("Monotone Ayşe");
    expect(r.ok && parseFileName(`${r.stem}.wav`)).toMatchObject({ kind: "case", base: "monotone", person: "ayse" });
  });
  it("ffmpeg: 16 kHz mono 16-bit", () => {
    expect(ffmpegArgs("a.m4a", "b.wav").join(" ")).toContain("-ac 1 -ar 16000 -c:a pcm_s16le b.wav");
  });
});
