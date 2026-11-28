// Test ses seti kontrolü (proje.md Ek B). Kullanım: npm run check:audio [-- <klasör>]
// Hata (✗) varsa çıkış kodu 1. Uyarılar (⚠) bench'i durdurmaz ama düzeltilmesi iyi olur.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import {
  analyzeSignal, checkCompleteness, checkSignal, checkTranscript, checkWavFormat, countFillers, decodeTranscript,
  parseFileName, pcm16Samples, pitchStdSemitones, readWavInfo, type Issue, type PresentFile,
} from "./audio-set/check";
import { AUDIO_BASES, type AudioBase } from "./audio-set/texts";
import { THRESHOLDS } from "../lib/config";

const dir = process.argv[2] ?? "tests/fixtures/audio";
const ICON = { error: "✗", warn: "⚠", info: "·" } as const;
let errors = 0;
let warnings = 0;

function print(indent: string, issues: Issue[]) {
  for (const i of issues) {
    if (i.level === "error") errors++;
    if (i.level === "warn") warnings++;
    console.log(`${indent}${ICON[i.level]} ${i.msg}`);
  }
}

if (!existsSync(dir)) {
  console.log(`✗ Klasör yok: ${dir}\n  Kayıtları buraya koyun (proje.md Ek B).`);
  process.exit(1);
}

const files = readdirSync(dir).filter((f) => statSync(path.join(dir, f)).isFile());
const present: PresentFile[] = [];
let totalBytes = 0;
let hasE2E = false;

console.log(`\nSes seti kontrolü: ${path.resolve(dir)}\n`);
console.log("Dosya adları");
const nameIssues: Issue[] = [];
for (const f of files) {
  const p = parseFileName(f);
  if (p.kind === "case") present.push({ base: p.base, person: p.person, ext: p.ext });
  else if (p.kind === "e2e") hasE2E = true;
  else if (p.kind === "invalid") nameIssues.push({ level: "error", msg: `${f}: ${p.reason}` });
  else if (!f.startsWith(".")) nameIssues.push({ level: "info", msg: `${f}: ses seti dosyası değil, yok sayıldı` });
  if (f.endsWith(".wav")) totalBytes += statSync(path.join(dir, f)).size;
}
print("  ", nameIssues);
if (!nameIssues.some((i) => i.level === "error")) console.log("  ✓ adlandırma uygun");

console.log("\nEksik dosyalar");
const { people, issues: completeness } = checkCompleteness(present, AUDIO_BASES);
print("  ", completeness);
if (!completeness.length) console.log("  ✓ herkesin 9 kaydı ve 9 .txt'si tam");

const pitchStd = new Map<string, number | null>();

for (const person of people) {
  console.log(`\n── ${person} ──`);
  for (const base of AUDIO_BASES) {
    const name = `${base}_${person}`;
    const wavPath = path.join(dir, `${name}.wav`);
    const txtPath = path.join(dir, `${name}.txt`);
    const issues: Issue[] = [];
    let summary = "";

    if (existsSync(wavPath)) {
      const bytes = new Uint8Array(readFileSync(wavPath));
      try {
        const wav = readWavInfo(bytes);
        const fmt = checkWavFormat(wav);
        issues.push(...fmt);
        if (fmt.length === 0) { // biçim yanlışsa süre/sessizlik ölçümü anlamsız
          const samples = pcm16Samples(bytes, wav);
          const a = analyzeSignal(samples, wav.sampleRate);
          issues.push(...checkSignal(base, a));
          summary = `${a.durationSec.toFixed(1)} sn`;
          if (a.innerSilencesSec.length) summary += ` · sessizlikler: ${a.innerSilencesSec.map((s) => `${s}s`).join(" ")}`;
          if (base === "monotone" || base === "lively") pitchStd.set(name, pitchStdSemitones(samples, wav.sampleRate));
        }
      } catch (e) {
        issues.push({ level: "error", msg: (e as Error).message });
      }
    }
    if (existsSync(txtPath)) {
      const { text, issues: enc } = decodeTranscript(new Uint8Array(readFileSync(txtPath)));
      issues.push(...enc);
      if (!enc.length) {
        issues.push(...checkTranscript(base as AudioBase, text));
        const f = countFillers(text);
        const n = Object.values(f).reduce((a, b) => a + b, 0);
        if (n) summary += `${summary ? " · " : ""}dolgu: ${Object.entries(f).map(([k, v]) => `${k}×${v}`).join(" ")}`;
      }
    }
    if (!existsSync(wavPath) && !existsSync(txtPath)) continue;
    const mark = issues.some((i) => i.level === "error") ? "✗" : issues.some((i) => i.level === "warn") ? "⚠" : "✓";
    console.log(`  ${mark} ${base.padEnd(14)} ${summary}`);
    print("      ", issues);
  }

  const mono = pitchStd.get(`monotone_${person}`);
  const lively = pitchStd.get(`lively_${person}`);
  if (mono != null && lively != null) {
    const line = `  perde std: monotone ${mono.toFixed(1)} st · lively ${lively.toFixed(1)} st (eşikler: < ${THRESHOLDS.monotony.monotoneBelow} monoton, > ${THRESHOLDS.monotony.livelyAbove} canlı)`;
    console.log(line);
    if (mono >= lively) print("  ", [{ level: "warn", msg: "monotone kaydı lively'den daha az tek düze değil — tonları daha belirgin ayırıp tekrar kaydedin" }]);
  }
}

console.log("\nGenel");
console.log(`  · ${people.length} kişi: ${people.join(", ") || "—"}`);
console.log(`  · toplam wav: ${(totalBytes / 1024 / 1024).toFixed(1)} MB`);
console.log(hasE2E ? "  ✓ zk-demo.wav var (E2E-2 sesli testi çalışır)" : "  · zk-demo.wav yok — bir zk-demo_<kişi>.wav kopyalanırsa E2E-2 sesli testi açılır");
console.log(`\n${errors ? "✗" : "✓"} ${errors} hata, ${warnings} uyarı\n`);
process.exit(errors ? 1 : 0);
