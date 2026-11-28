// Bench ortak yardımcıları: yüzdelikler, WER, ses seti okuma, sonuç yazma.
// Çalıştırma: node --env-file=.env --import tsx scripts/provider-bench/<script>.ts  (npm run bench:* bunu yapar)
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tokenizeTr } from "../../lib/metrics/normalize";

export const AUDIO_DIR = "tests/fixtures/audio";
export const RESULTS = "docs/bench-results.md";
export const OUT_DIR = "bench-out";
export const REPS = Number(process.env.BENCH_REPS ?? 10);

export function percentile(xs: number[], p: number): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx]!;
}

export const p50 = (xs: number[]) => percentile(xs, 50);
export const p90 = (xs: number[]) => percentile(xs, 90);

/** Kelime hata oranı (normalize edilmiş Türkçe tokenlar üzerinde). */
export function wer(reference: string, hypothesis: string): number {
  const r = tokenizeTr(reference);
  const h = tokenizeTr(hypothesis);
  if (r.length === 0) return h.length ? 1 : 0;
  const d = Array.from({ length: r.length + 1 }, (_, i) => [i, ...new Array<number>(h.length).fill(0)]);
  for (let j = 1; j <= h.length; j++) d[0]![j] = j;
  for (let i = 1; i <= r.length; i++) {
    for (let j = 1; j <= h.length; j++) {
      const cost = r[i - 1] === h[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
    }
  }
  return d[r.length]![h.length]! / r.length;
}

export interface AudioCase { name: string; base: string; person: string; wavPath: string; truth: string }

/** tests/fixtures/audio/<dosya>_<kişi>.wav + aynı isimli .txt */
export function listAudio(filter?: (base: string) => boolean): AudioCase[] {
  if (!existsSync(AUDIO_DIR)) return [];
  return readdirSync(AUDIO_DIR)
    .filter((f) => f.endsWith(".wav"))
    .map((f) => {
      const name = f.replace(/\.wav$/, "");
      const [base, person = "?"] = name.split("_");
      const txt = path.join(AUDIO_DIR, `${name}.txt`);
      return { name, base: base!, person, wavPath: path.join(AUDIO_DIR, f), truth: existsSync(txt) ? readFileSync(txt, "utf8").trim() : "" };
    })
    .filter((c) => c.truth && (!filter || filter(c.base)));
}

export function requireEnv(...names: string[]): boolean {
  const missing = names.filter((n) => !process.env[n]);
  if (missing.length) console.warn(`  ⚠ atlandı — eksik env: ${missing.join(", ")}`);
  return missing.length === 0;
}

export function fmtMs(n: number) {
  return Number.isFinite(n) ? `${Math.round(n)} ms` : "—";
}
export function fmtPct(n: number) {
  return Number.isFinite(n) ? `%${(n * 100).toFixed(1)}` : "—";
}

/** docs/bench-results.md sonuna tarihli bir bölüm ekler. */
export function writeSection(title: string, headers: string[], rows: (string | number)[][], notes: string[] = []) {
  if (!existsSync(RESULTS)) writeFileSync(RESULTS, "# Bench sonuçları\n\n> Script'ler bu dosyaya otomatik ekler. Her ölçüm en az 10 tekrar; p50 / p90.\n");
  const lines = [
    "",
    `## ${title} — ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
    "",
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.join(" | ")} |`),
    ...(notes.length ? ["", ...notes.map((n) => `- ${n}`)] : []),
    "",
  ];
  appendFileSync(RESULTS, lines.join("\n"));
  console.log(lines.join("\n"));
}

export function ensureOut(sub: string) {
  const d = path.join(OUT_DIR, sub);
  mkdirSync(d, { recursive: true });
  return d;
}

/** fetch + ilk bayt süresi (TTFB) + toplam süre. */
export async function timedFetch(url: string, init: RequestInit): Promise<{ ttfbMs: number; totalMs: number; status: number; bytes: Uint8Array; contentType: string | null }> {
  const t0 = performance.now();
  const res = await fetch(url, init);
  const reader = res.body?.getReader();
  let ttfb = NaN;
  const chunks: Uint8Array[] = [];
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (Number.isNaN(ttfb)) ttfb = performance.now() - t0;
      chunks.push(value);
    }
  }
  const total = performance.now() - t0;
  const bytes = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let off = 0;
  for (const c of chunks) {
    bytes.set(c, off);
    off += c.length;
  }
  return { ttfbMs: ttfb, totalMs: total, status: res.status, bytes, contentType: res.headers.get("content-type") };
}

export function wavBlob(p: string) {
  return new Blob([readFileSync(p)], { type: "audio/wav" });
}
