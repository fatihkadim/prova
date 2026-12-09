import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error — düz .mjs betiği, tip bildirimi yok
import { WARMUP_TARGETS, withLocalHost } from "../../scripts/dev-warmup.mjs";

/** app/ altındaki her sayfa ve API rotasını adres kalıbına çevirir: app/case/[scenarioId]/page.tsx → /case/[^/]+ */
function appRoutes(dir = path.resolve("app"), base = ""): RegExp[] {
  const out: RegExp[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...appRoutes(full, `${base}/${name}`));
    else if (name === "page.tsx" || name === "route.ts") {
      const pattern = (base || "/").replace(/\[[^\]]+\]/g, "[^/]+");
      out.push(new RegExp("^" + pattern + "([?]|$)"));
    }
  }
  return out;
}

describe("dev ısınma listesi", () => {
  const targets = (WARMUP_TARGETS as { method: string; path: string }[]).map((t) => t.path);

  it("app/ altındaki her sayfa ve API ısınma listesinde var (yeni rota eklenince liste unutulmasın)", () => {
    const missing = appRoutes().filter((re) => !targets.some((p) => re.test(p)));
    expect(missing.map(String)).toEqual([]);
  });

  it("API'lere hiçbir zaman POST/PATCH gitmez (ücretli sağlayıcı çağrılmasın, veri yazılmasın)", () => {
    for (const t of WARMUP_TARGETS as { method: string; path: string }[]) {
      expect(t.method, t.path).toBe("GET");
    }
  });
});

describe("withLocalHost", () => {
  it("adres verilmemişse yalnızca 127.0.0.1'i dinler", () => {
    expect(withLocalHost(["-p", "3000"])).toEqual(["-p", "3000", "-H", "127.0.0.1"]);
    expect(withLocalHost([])).toEqual(["-H", "127.0.0.1"]);
  });
  it("bilerek verilen adrese dokunmaz", () => {
    expect(withLocalHost(["-H", "0.0.0.0"])).toEqual(["-H", "0.0.0.0"]);
    expect(withLocalHost(["--hostname", "0.0.0.0"])).toEqual(["--hostname", "0.0.0.0"]);
    expect(withLocalHost(["--hostname=0.0.0.0"])).toEqual(["--hostname=0.0.0.0"]);
  });
});
