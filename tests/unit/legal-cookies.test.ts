// Çerez politikası (lib/legal/cookies.ts) uygulamanın tarayıcıda sakladığı her şeyi listeliyor mu?
// Kod taranır: listede olmayan bir "prova-…" anahtarı ya da kullanılmayan bir liste satırı testi düşürür.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE_NOTICE_KEY, STORED_ITEMS } from "@/lib/legal/cookies";
import { controllerInfo, isPlaceholder } from "@/lib/legal/controller";
import { activeProcessors } from "@/lib/privacy/processors";

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx|mjs)$/.test(name)) out.push(full);
  }
  return out;
}

const ROOTS = ["app", "components", "lib"].map((d) => path.resolve(d));
const LEGAL_DIR = path.resolve("lib/legal");
const FILES = ROOTS.flatMap(sourceFiles).filter((f) => !f.startsWith(LEGAL_DIR));
const base = (name: string) => name.split(":")[0];
const listed = new Set(STORED_ITEMS.map((i) => base(i.name)));

describe("çerez ve yerel depolama listesi", () => {
  it("koddaki her 'prova-…' anahtarı çerez politikasında var", () => {
    const missing = new Set<string>();
    for (const f of FILES) {
      for (const m of readFileSync(f, "utf8").matchAll(/["'`](prova-[a-z-]+)(?::|["'`])/g)) {
        if (!listed.has(m[1])) missing.add(`${m[1]} (${path.relative(process.cwd(), f)})`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it("listedeki her kayıt kodda gerçekten kullanılıyor (eskimiş satır kalmasın)", () => {
    const code = FILES.map((f) => readFileSync(f, "utf8")).join("\n");
    const unused = [...listed].filter((n) => !code.includes(`"${n}"`) && !code.includes(`"${n}:`) && !code.includes(`\`${n}:`));
    // Bilgilendirmenin anahtarı lib/legal içinde tanımlı; bileşen onu içe aktarır.
    expect(unused.filter((n) => n !== COOKIE_NOTICE_KEY)).toEqual([]);
    expect(code).toContain("COOKIE_NOTICE_KEY");
  });

  it("tarayıcı depolamasına yazan her dosya listedeki bir anahtarı kullanıyor", () => {
    const KNOWN = ["THEME_KEY", "ROLE_COOKIE", "NAME_COOKIE", "DEVICE_COOKIE", "COOKIE_NOTICE_KEY", "tourKey("];
    // Genel "görüldü" deposu anahtarı çağırandan alır; çağrılar aşağıdaki testte ayrıca denetlenir.
    const GENERIC = [path.resolve("lib/seen-store.ts")];
    const offenders = FILES.filter((f) => {
      if (GENERIC.includes(f)) return false;
      const s = readFileSync(f, "utf8");
      if (!/localStorage\.setItem|sessionStorage\.setItem|document\.cookie\s*=|cookies\.set\(/.test(s)) return false;
      return !/["'`]prova-[a-z-]+/.test(s) && !KNOWN.some((k) => s.includes(k));
    });
    expect(offenders.map((f) => path.relative(process.cwd(), f))).toEqual([]);
  });

  it("genel 'görüldü' deposu (useSeen) yalnızca listedeki anahtarlarla çağrılıyor", () => {
    const calls: string[] = [];
    for (const f of FILES.filter((x) => x !== path.resolve("lib/seen-store.ts"))) {
      for (const m of readFileSync(f, "utf8").matchAll(/useSeen\(([^,)]+)/g)) calls.push((m[1] ?? "").trim());
    }
    const bad = calls.filter((a) => a !== "COOKIE_NOTICE_KEY" && !a.startsWith("tourKey("));
    expect(bad).toEqual([]);
    expect(calls).toContain("COOKIE_NOTICE_KEY");
  });

  it("her satır eksiksiz; yalnızca zorunlu ve tercih kategorileri, hepsi birinci taraf", () => {
    for (const i of STORED_ITEMS) {
      expect(i.purpose.length, i.name).toBeGreaterThan(20);
      expect(i.content.length, i.name).toBeGreaterThan(0);
      expect(i.duration.length, i.name).toBeGreaterThan(0);
      expect(["Zorunlu", "İşlevsel (tercih)"]).toContain(i.category);
      expect(i.party).toBe("Birinci taraf");
    }
    expect(new Set(STORED_ITEMS.map((i) => i.name)).size).toBe(STORED_ITEMS.length);
  });
});

describe("veri sorumlusu bilgileri", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("doldurulmamış alanlar görünür yer tutucudur ve metin 'eksik' sayılır", () => {
    for (const k of ["LEGAL_CONTROLLER_NAME", "LEGAL_ADDRESS", "LEGAL_KEP", "LEGAL_EMAIL", "LEGAL_PHONE", "LEGAL_MERSIS", "LEGAL_VERBIS", "LEGAL_SCC_NOTICE", "LEGAL_HOSTING"]) vi.stubEnv(k, "");
    const c = controllerInfo();
    expect(c.incomplete).toBe(true);
    expect(isPlaceholder(c.name)).toBe(true);
    expect(isPlaceholder(c.effectiveDate)).toBe(false);
  });

  it("hepsi doluysa eksik değildir ve değerler aynen gösterilir", () => {
    const vals: Record<string, string> = {
      LEGAL_CONTROLLER_NAME: "Örnek Eğitim A.Ş.", LEGAL_ADDRESS: "Ankara", LEGAL_KEP: "ornek@hs01.kep.tr", LEGAL_EMAIL: "kvkk@ornek.test",
      LEGAL_PHONE: "0312 000 00 00", LEGAL_MERSIS: "0000000000000000", LEGAL_VERBIS: "Kayıtlı", LEGAL_SCC_NOTICE: "1 Aralık 2026", LEGAL_HOSTING: "Türkiye",
    };
    for (const [k, v] of Object.entries(vals)) vi.stubEnv(k, v);
    const c = controllerInfo();
    expect(c.incomplete).toBe(false);
    expect(c.name).toBe("Örnek Eğitim A.Ş.");
    expect(c.kep).toBe("ornek@hs01.kep.tr");
  });
});

describe("hizmet sağlayıcı listesi yapılandırmadan üretilir", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("varsayılan yapılandırmada OpenAI (dil modeli + canlı/sonradan yazıya çevirme) ve seslendirme hizmetleri listelenir", () => {
    vi.stubEnv("LLM_PROVIDER", "openai");
    vi.stubEnv("LIVE_STT_PROVIDER", "openai-realtime");
    vi.stubEnv("POSTCALL_STT_PROVIDER", "whisper");
    vi.stubEnv("TTS_PROVIDER", "freya");
    const ps = activeProcessors();
    const openai = ps.find((p) => p.name.startsWith("OpenAI"))!;
    expect(openai.receivesUserContent).toBe(true);
    expect(openai.abroad).toBe(true);
    expect(openai.id).toContain("llm");
    expect(openai.id).toContain("stt-canli");
    expect(ps.find((p) => p.name.startsWith("ElevenLabs"))?.receivesUserContent).toBe(false);
    expect(ps.find((p) => p.name.startsWith("Freya"))?.abroad).toBeNull(); // yeri teyit edilmedi: metin bunu söylemeli
    expect(new Set(ps.map((p) => p.name)).size).toBe(ps.length); // aynı sağlayıcı bir kez
  });

  it("deneme (mock) yapılandırmasında dışarıya giden hiçbir veri yoktur", () => {
    for (const k of ["LLM_PROVIDER", "LIVE_STT_PROVIDER", "POSTCALL_STT_PROVIDER", "TTS_PROVIDER"]) vi.stubEnv(k, "mock");
    expect(activeProcessors()).toEqual([]);
  });

  it("Anthropic seçilince dil modeli sağlayıcısı değişir, kullanıcı içeriği alan her sağlayıcı listede kalır", () => {
    vi.stubEnv("LLM_PROVIDER", "anthropic");
    vi.stubEnv("LIVE_STT_PROVIDER", "mock");
    vi.stubEnv("POSTCALL_STT_PROVIDER", "mock");
    vi.stubEnv("TTS_PROVIDER", "mock");
    const ps = activeProcessors();
    expect(ps.map((p) => p.id)).toEqual(["llm"]);
    expect(ps[0]?.name).toMatch(/^Anthropic/);
  });
});
