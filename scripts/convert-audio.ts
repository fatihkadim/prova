// Telefon kayıtlarını (iPhone .m4a vb.) ses setine çevirir: 16 kHz mono 16-bit WAV + .txt kopyası.
// Kullanım: npm run convert:audio [-- <kaynak klasör> [<hedef klasör>]]
// Varsayılan kaynak tests/fixtures/audio/iphone, hedef tests/fixtures/audio. Sonra: npm run check:audio
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { AUDIO_INPUT_EXTS, ffmpegArgs, normalizeRecordingStem } from "./audio-set/convert";

const src = process.argv[2] ?? "tests/fixtures/audio/iphone";
const out = process.argv[3] ?? "tests/fixtures/audio";
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";

if (!existsSync(src)) {
  console.log(`✗ Kaynak klasör yok: ${path.resolve(src)}\n  Telefondan gelen dosyaları buraya koyun.`);
  process.exit(1);
}
const probe = spawnSync(ffmpeg, ["-version"], { encoding: "utf8" });
if (probe.error || probe.status !== 0) {
  console.log("✗ ffmpeg bulunamadı. Kurmak için PowerShell'de:\n    winget install Gyan.FFmpeg\n  Sonra terminali kapatıp yeniden açın ve bu komutu tekrar çalıştırın.");
  process.exit(1);
}
mkdirSync(out, { recursive: true });

const audioExts: readonly string[] = AUDIO_INPUT_EXTS;
const written = new Map<string, string>(); // hedef → kaynak
let ok = 0;
let failed = 0;

console.log(`\nDönüştürme: ${path.resolve(src)} → ${path.resolve(out)}\n`);
for (const f of readdirSync(src).sort()) {
  const full = path.join(src, f);
  if (!statSync(full).isFile()) continue;
  const dot = f.lastIndexOf(".");
  const ext = dot > 0 ? f.slice(dot + 1).toLowerCase() : "";
  const isAudio = audioExts.includes(ext);
  if (!isAudio && ext !== "txt") {
    console.log(`  · atlandı: ${f}`);
    continue;
  }
  const name = normalizeRecordingStem(f.slice(0, dot));
  if (!name.ok) {
    console.log(`  ✗ ${f}: ${name.reason}`);
    failed++;
    continue;
  }
  const target = `${name.stem}.${isAudio ? "wav" : "txt"}`;
  const prev = written.get(target);
  if (prev) {
    console.log(`  ✗ ${f}: ${target} zaten "${prev}" dosyasından yazıldı; iki kayıttan birini silin ya da yeniden adlandırın`);
    failed++;
    continue;
  }
  const dest = path.join(out, target);
  if (isAudio) {
    const r = spawnSync(ffmpeg, ffmpegArgs(full, dest), { encoding: "utf8" });
    if (r.status !== 0) {
      console.log(`  ✗ ${f}: ffmpeg hatası\n      ${(r.stderr || String(r.error)).trim().split("\n").join("\n      ")}`);
      failed++;
      continue;
    }
  } else {
    copyFileSync(full, dest);
  }
  written.set(target, f);
  console.log(`  ✓ ${f} → ${target}`);
  ok++;
}

console.log(`\n${ok} dosya yazıldı, ${failed} hata.`);
if (ok > 0) console.log("Şimdi kontrol edin: npm run check:audio");
process.exit(failed > 0 ? 1 : 0);
