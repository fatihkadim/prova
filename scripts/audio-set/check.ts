// Ses seti kontrolü — saf fonksiyonlar (tests/unit/audio-set.test.ts). Çalıştırıcı: scripts/check-audio-set.ts
import { tokenizeTr } from "../../lib/metrics/normalize";
import { detectPitch } from "../../lib/audio/pitch";
import { semitoneStd } from "../../lib/metrics/monotony";
import { wer } from "../provider-bench/common";
import { AUDIO_SET, CANONICAL_FILLERS, isAudioBase, type AudioBase } from "./texts";

export type Level = "error" | "warn" | "info";
export interface Issue { level: Level; msg: string }
const err = (msg: string): Issue => ({ level: "error", msg });
const warn = (msg: string): Issue => ({ level: "warn", msg });

// ── Dosya adı ────────────────────────────────────────

export type ParsedName =
  | { kind: "case"; base: AudioBase; person: string; ext: "wav" | "txt" }
  | { kind: "e2e" }
  | { kind: "other" }
  | { kind: "invalid"; reason: string };

const TR_CHARS = /[çğıöşüÇĞİÖŞÜ]/;

export function parseFileName(file: string): ParsedName {
  if (file === "zk-demo.wav") return { kind: "e2e" };
  const ext = file.split(".").pop()?.toLowerCase();
  if (ext !== "wav" && ext !== "txt") return { kind: "other" };
  const stem = file.slice(0, -(ext.length + 1));
  if (file !== file.toLowerCase() && !TR_CHARS.test(file)) return { kind: "invalid", reason: "büyük harf var; dosya adları küçük harf olmalı" };
  if (TR_CHARS.test(file)) return { kind: "invalid", reason: "Türkçe karakter var (ç ğ ı ö ş ü); örn. ayşe → ayse" };
  if (/\s/.test(file)) return { kind: "invalid", reason: "boşluk var" };
  if (!file.endsWith(`.${ext}`)) return { kind: "invalid", reason: "uzantı küçük harf olmalı (.wav / .txt)" };
  const parts = stem.split("_");
  if (parts.length !== 2) return { kind: "invalid", reason: "biçim <kayıt>_<kişi> olmalı, tek alt çizgi (_)" };
  const [base, person] = parts as [string, string];
  if (!isAudioBase(base)) return { kind: "invalid", reason: `bilinmeyen kayıt adı "${base}"` };
  if (!/^[a-z0-9]+$/.test(person)) return { kind: "invalid", reason: `kişi adı "${person}" yalnız harf/rakam olmalı` };
  return { kind: "case", base, person, ext };
}

// ── WAV başlığı ──────────────────────────────────────

export interface WavInfo { format: number; channels: number; sampleRate: number; bits: number; dataOffset: number; dataBytes: number; durationSec: number }

export function readWavInfo(bytes: Uint8Array): WavInfo {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o: number) => String.fromCharCode(...bytes.subarray(o, o + 4));
  if (bytes.length < 12 || tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new Error("WAV değil (RIFF/WAVE başlığı yok) — gerçekten .wav olarak dışa aktarıldı mı?");
  let off = 12;
  let fmt: Omit<WavInfo, "dataOffset" | "dataBytes" | "durationSec"> | null = null;
  while (off + 8 <= bytes.length) {
    const id = tag(off);
    const size = v.getUint32(off + 4, true);
    if (id === "fmt ") {
      let format = v.getUint16(off + 8, true);
      if (format === 0xfffe && size >= 26) format = v.getUint16(off + 8 + 24, true); // WAVE_FORMAT_EXTENSIBLE alt biçimi
      fmt = { format, channels: v.getUint16(off + 10, true), sampleRate: v.getUint32(off + 12, true), bits: v.getUint16(off + 22, true) };
    } else if (id === "data") {
      if (!fmt) throw new Error("WAV bozuk: fmt bölümü data'dan önce yok");
      const dataBytes = Math.min(size, bytes.length - off - 8);
      const bytesPerSec = fmt.sampleRate * fmt.channels * (fmt.bits / 8);
      return { ...fmt, dataOffset: off + 8, dataBytes, durationSec: bytesPerSec ? dataBytes / bytesPerSec : 0 };
    }
    off += 8 + size + (size % 2);
  }
  throw new Error("WAV bozuk: data bölümü yok");
}

export function checkWavFormat(i: WavInfo): Issue[] {
  const out: Issue[] = [];
  if (i.format !== 1) out.push(err(i.format === 3 ? "32-bit float kaydedilmiş; Kodlama: Signed 16-bit PCM seçin" : `PCM değil (biçim kodu ${i.format}); Kodlama: Signed 16-bit PCM`));
  if (i.channels !== 1) out.push(err(`${i.channels} kanal; Mono olmalı (Dışa Aktar → Kanallar: Mono)`));
  if (i.sampleRate !== 16000) out.push(err(`${i.sampleRate} Hz; 16000 Hz olmalı (Proje hızı / ffmpeg -ar 16000)`));
  if (i.bits !== 16) out.push(err(`${i.bits} bit; 16 bit olmalı`));
  return out;
}

export function pcm16Samples(bytes: Uint8Array, i: WavInfo): Float32Array {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const frames = Math.floor(i.dataBytes / 2 / i.channels);
  const out = new Float32Array(frames);
  for (let k = 0; k < frames; k++) out[k] = v.getInt16(i.dataOffset + k * 2 * i.channels, true) / 0x8000;
  return out;
}

// ── Sinyal ───────────────────────────────────────────

export interface SignalAnalysis {
  durationSec: number;
  peak: number;
  clipRatio: number;
  leadingSilenceSec: number;
  trailingSilenceSec: number;
  /** Konuşma içindeki ≥ 1 sn'lik sessizlikler (sn). */
  innerSilencesSec: number[];
}

const FRAME_SEC = 0.02;

function percentile(xs: number[], p: number): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] ?? 0;
}

export function analyzeSignal(samples: Float32Array, sampleRate: number): SignalAnalysis {
  const durationSec = samples.length / sampleRate;
  let peak = 0;
  let clipped = 0;
  for (const s of samples) {
    const a = Math.abs(s);
    if (a > peak) peak = a;
    if (a >= 0.999) clipped++;
  }
  const frameLen = Math.max(1, Math.round(sampleRate * FRAME_SEC));
  const rms: number[] = [];
  for (let o = 0; o + frameLen <= samples.length; o += frameLen) {
    let e = 0;
    for (let k = o; k < o + frameLen; k++) e += samples[k]! * samples[k]!;
    rms.push(Math.sqrt(e / frameLen));
  }
  const floor = percentile(rms, 10);
  const loud = percentile(rms, 95);
  // Gürültü tabanına göre göreli eşik; konuşmanın üstüne çıkmasın.
  const thr = Math.min(Math.max(floor * 3, 0.005), loud * 0.25);
  const voiced = rms.map((r) => r > thr);
  const first = voiced.indexOf(true);
  const last = voiced.lastIndexOf(true);
  const innerSilencesSec: number[] = [];
  if (first >= 0) {
    let run = 0;
    for (let k = first; k <= last; k++) {
      if (!voiced[k]) run++;
      else {
        if (run * FRAME_SEC >= 1) innerSilencesSec.push(Math.round(run * FRAME_SEC * 10) / 10);
        run = 0;
      }
    }
  }
  return {
    durationSec,
    peak,
    clipRatio: samples.length ? clipped / samples.length : 0,
    leadingSilenceSec: first < 0 ? durationSec : first * FRAME_SEC,
    trailingSilenceSec: first < 0 ? durationSec : (rms.length - 1 - last) * FRAME_SEC,
    innerSilencesSec,
  };
}

export function checkSignal(base: AudioBase, a: SignalAnalysis): Issue[] {
  const out: Issue[] = [];
  const [min, max] = AUDIO_SET[base].durationSec;
  if (a.peak < 0.01) return [err("kayıt boş ya da sessiz — mikrofon seçili mi?")];
  if (a.durationSec < min || a.durationSec > max) out.push(warn(`süre ${a.durationSec.toFixed(1)} sn; beklenen ${min}–${max} sn`));
  if (a.clipRatio > 0.001) out.push(warn(`ses kırpılmış (%${(a.clipRatio * 100).toFixed(2)} örnek tavanda) — mikrofon seviyesini düşürün`));
  else if (a.peak < 0.06) out.push(warn(`çok kısık (tepe ${(20 * Math.log10(a.peak)).toFixed(0)} dB) — yaklaşın ya da seviyeyi artırın`));
  if (a.leadingSilenceSec < 0.15) out.push(warn("başı kesik olabilir — kayda basıp 1 sn bekleyin"));
  if (a.trailingSilenceSec < 0.15) out.push(warn("sonu kesik olabilir — bitince 1 sn bekleyip durdurun"));
  const long = a.innerSilencesSec.filter((s) => s >= 2.5);
  if (base === "long-pauses" && long.length < 3) {
    out.push(warn(`≥ 2,5 sn'lik ${long.length} sessizlik bulundu; 3 tane 3 sn'lik susma bekleniyor`));
  }
  if (base === "zk-demo" && !a.innerSilencesSec.some((s) => s >= 3.5)) {
    out.push(warn("4–5 sn'lik sessizlik (Elif ağlarken) bulunamadı"));
  }
  if (base === "fast" && long.length > 0) out.push(warn("hızlı okumada uzun sessizlik var"));
  return out;
}

/** Konuşma bölümlerinden perde semiton std'si (monotone/lively karşılaştırması). Yetersiz örnekte null. */
export function pitchStdSemitones(samples: Float32Array, sampleRate: number): number | null {
  const win = 1024;
  const hop = Math.round(sampleRate * 0.04);
  const hz: number[] = [];
  for (let o = 0; o + win <= samples.length; o += hop) {
    const p = detectPitch(samples.subarray(o, o + win), sampleRate);
    if (p !== null) hz.push(p);
  }
  return hz.length >= 20 ? semitoneStd(hz) : null;
}

// ── Transkript ───────────────────────────────────────

export function decodeTranscript(bytes: Uint8Array): { text: string; issues: Issue[] } {
  const text = new TextDecoder("utf-8").decode(bytes).replace(/^﻿/, "").trim();
  if (text.includes("�")) {
    return { text, issues: [err("UTF-8 değil (Türkçe harfler bozuk) — Not Defteri'nde Farklı Kaydet → Kodlama: UTF-8")] };
  }
  return { text, issues: [] };
}

/** "bir şey", "her şey" gibi kullanımlarda "şey" dolgu değil, isimdir. */
const SEY_AS_NOUN_AFTER = new Set(["bir", "her", "hiçbir", "bu", "şu", "o", "öyle", "böyle", "şöyle", "başka"]);

export function countFillers(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  const tokens = tokenizeTr(text);
  tokens.forEach((t, i) => {
    if (!(CANONICAL_FILLERS as readonly string[]).includes(t)) return;
    if (t === "şey" && SEY_AS_NOUN_AFTER.has(tokens[i - 1] ?? "")) return;
    counts[t] = (counts[t] ?? 0) + 1;
  });
  return counts;
}

export function checkTranscript(base: AudioBase, text: string): Issue[] {
  if (!text) return [err(".txt boş — söylediğiniz metni yazın")];
  const out: Issue[] = [];
  if (/[()*[\]]|\bsn\b/i.test(text)) out.push(warn("parantez/yıldız ya da \"sn\" notu var — yalnızca söylenen kelimeler yazılmalı"));

  const odd = new Set<string>();
  for (const t of tokenizeTr(text)) {
    if (/^[ıi]{2,}h?$/.test(t) && t !== "ııı") odd.add(t);
    else if (/^e{2,}h?$/.test(t) && t !== "eee") odd.add(t);
    else if (/^[ıie]+h?m+$/.test(t)) odd.add(t);
  }
  if (odd.size) out.push(warn(`dolgu yazımı farklı: ${[...odd].map((t) => `"${t}"`).join(", ")} → ${CANONICAL_FILLERS.join(", ")} kullanın`));

  const total = Object.values(countFillers(text)).reduce((a, b) => a + b, 0);
  if ((base === "fillers-heavy" || base === "noisy") && total < 5) out.push(warn(`yalnız ${total} dolgu kelimesi yazılmış; bu kayıtta ~9 bekleniyor (söylediyseniz .txt'ye de yazın)`));
  if (base === "clean-short" && total > 0) out.push(warn(`dolgusuz olması gereken kayıtta ${total} dolgu var (söylediyseniz sorun değil, kayıt tekrarlanabilir)`));

  const w = wer(AUDIO_SET[base].text, text);
  if (w > 0.4) out.push(warn(`Ek B metninden çok farklı (kelime farkı %${Math.round(w * 100)}) — doğru dosya mı, metin eksik mi?`));
  return out;
}

// ── Bütünlük ─────────────────────────────────────────

export interface PresentFile { base: AudioBase; person: string; ext: "wav" | "txt" }

export function checkCompleteness(files: PresentFile[], bases: readonly AudioBase[]): { people: string[]; issues: Issue[] } {
  const people = [...new Set(files.map((f) => f.person))].sort();
  const has = new Set(files.map((f) => `${f.base}_${f.person}.${f.ext}`));
  const issues: Issue[] = [];
  for (const p of people) {
    for (const b of bases) {
      const wav = has.has(`${b}_${p}.wav`);
      const txt = has.has(`${b}_${p}.txt`);
      if (!wav && !txt) issues.push(err(`${p}: ${b} kaydı yok`));
      else if (!wav) issues.push(err(`${p}: ${b}_${p}.wav yok (.txt var)`));
      else if (!txt) issues.push(err(`${p}: ${b}_${p}.txt yok (.wav var)`));
    }
  }
  if (people.length === 0) issues.push(err("hiç kayıt bulunamadı — dosyalar <kayıt>_<kişi>.wav/.txt adıyla bu klasörde mi?"));
  else if (people.length < 3) issues.push(warn(`${people.length} kişi bulundu; Ek B 3 kişi istiyor`));
  return { people, issues };
}
