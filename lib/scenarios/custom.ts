// Eğitmen senaryoları: data/scenarios-custom/<id>.json (CUSTOM_SCENARIOS_DIR). Sunucuda okunur, şemayla doğrulanır.
// Silme yumuşaktır: dosya "<id>.json.silindi" olur; senaryo listelenmez ama eski karneler açılmaya devam eder.
// Önbellek: klasörün değişme zamanı + bu süreçteki yazma sayacı (her istekte dosya okunmaz).
import fs from "node:fs";
import path from "node:path";
import type { Scenario } from "@/lib/types";
import { serverConfig } from "@/lib/config";
import { CustomScenarioSchema } from "./schema";

/** En fazla bu kadar etkin eğitmen senaryosu (diski ve listeyi şişirmesin). */
export const MAX_CUSTOM_SCENARIOS = 50;
/** Bir kullanıcının (cihazın) en fazla bu kadar etkin kendi senaryosu olur. */
export const MAX_PERSONAL_SCENARIOS = 10;
/** Silinmişler dahil en fazla bu kadar senaryo dosyası (yumuşak silme diski sınırsız büyütemesin). */
export const MAX_CUSTOM_FILES = 1000;
const ARCHIVED = ".silindi";

export class CustomScenarioError extends Error {}

const dir = () => path.resolve(process.cwd(), serverConfig.customScenariosDir());

interface Snapshot { key: string; active: Scenario[]; archived: Scenario[] }
let cache: Snapshot | null = null;
let writes = 0;

function snapshot(): Snapshot {
  const d = dir();
  let stamp: string;
  try {
    stamp = String(fs.statSync(d).mtimeMs);
  } catch {
    return { key: "", active: [], archived: [] }; // klasör yok: eğitmen senaryosu yok
  }
  const key = `${d}|${stamp}|${writes}`;
  if (cache?.key === key) return cache;
  const active: Scenario[] = [];
  const archived: Scenario[] = [];
  for (const f of fs.readdirSync(d)) {
    const isArchived = f.endsWith(`.json${ARCHIVED}`);
    if (!isArchived && !f.endsWith(".json")) continue;
    try {
      const parsed = CustomScenarioSchema.safeParse(JSON.parse(fs.readFileSync(path.join(d, f), "utf8")));
      // Dosya adı kimlikle aynı olmalı (elle kopyalanmış/yeniden adlandırılmış dosya başka senaryonun yerine geçemez).
      if (parsed.success && f === `${parsed.data.id}.json${isArchived ? ARCHIVED : ""}`) {
        (isArchived ? archived : active).push(parsed.data as Scenario);
      } else {
        console.warn(`[senaryo] geçersiz eğitmen senaryosu atlandı: ${f}`);
      }
    } catch {
      console.warn(`[senaryo] okunamayan eğitmen senaryosu atlandı: ${f}`);
    }
  }
  active.sort((a, b) => (a.custom?.createdAt ?? "").localeCompare(b.custom?.createdAt ?? ""));
  cache = { key, active, archived };
  return cache;
}

/** Herkese görünen eğitmen senaryoları (kullanıcıların kendi senaryoları hariç). */
export function loadCustomScenarios(): Scenario[] {
  return snapshot().active.filter((s) => !s.custom?.owner);
}

/** Bu cihazın kendi oluşturduğu senaryolar (yeniden eskiye). */
export function personalScenarios(owner: string | null): Scenario[] {
  if (!owner) return [];
  return snapshot().active.filter((s) => s.custom?.owner === owner).reverse();
}

/** Kimlikle arama: eğitmen + kullanıcı senaryoları, silinmişler dahil (eski karneler açılabilsin). Erişim çağıranda denetlenir. */
export function findCustomScenario(id: string): Scenario | undefined {
  const s = snapshot();
  return s.active.find((x) => x.id === id) ?? s.archived.find((x) => x.id === id);
}

export function archivedCustomScenarios(): Scenario[] {
  return snapshot().archived;
}

/** Doğrular ve kaydeder (aynı kimlik varsa günceller). Geçici dosyaya yazıp yeniden adlandırır: yarım dosya kalmaz. */
export function saveCustomScenario(input: unknown): Scenario {
  const parsed = CustomScenarioSchema.safeParse(input);
  if (!parsed.success) throw new CustomScenarioError(`Senaryo geçersiz: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  const s = parsed.data as Scenario;
  const owner = s.custom?.owner ?? null;
  const prev = snapshot().active.find((x) => x.id === s.id);
  // Başkasının senaryosunun üzerine yazılamaz (aynı kimlik, farklı sahip).
  if (prev && (prev.custom?.owner ?? null) !== owner) throw new CustomScenarioError("Bu senaryoyu değiştiremezsiniz.");
  const exists = !!prev;
  const d = dir();
  if (!exists) {
    if (owner) {
      if (personalScenarios(owner).length >= MAX_PERSONAL_SCENARIOS) {
        throw new CustomScenarioError(`En fazla ${MAX_PERSONAL_SCENARIOS} kendi senaryonuz olabilir; önce birini silin.`);
      }
    } else if (loadCustomScenarios().length >= MAX_CUSTOM_SCENARIOS) {
      throw new CustomScenarioError(`En fazla ${MAX_CUSTOM_SCENARIOS} eğitmen senaryosu olabilir; önce birini silin.`);
    }
    // Silinmiş bir senaryonun kimliği yeniden kullanılmaz: eski karneler o kimlikle eski senaryoyu gösterir.
    if (fs.existsSync(path.join(d, `${s.id}.json${ARCHIVED}`))) {
      throw new CustomScenarioError("Bu kimlikle silinmiş bir senaryo var; yeni senaryo için başka bir kimlik kullanılır.");
    }
    if (snapshot().active.length + archivedCustomScenarios().length >= MAX_CUSTOM_FILES) {
      throw new CustomScenarioError(`Silinmişler dahil en fazla ${MAX_CUSTOM_FILES} senaryo saklanabilir; yöneticiye başvurun.`);
    }
  }
  fs.mkdirSync(d, { recursive: true });
  const file = path.join(d, `${s.id}.json`);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), "utf8");
  fs.renameSync(tmp, file);
  writes++;
  return s;
}

/**
 * Yumuşak silme. Senaryo yoksa false. owner verilirse yalnızca o cihazın kendi senaryosu silinir;
 * verilmezse (eğitmen) yalnızca eğitmen senaryosu.
 */
export function archiveCustomScenario(id: string, owner?: string | null): boolean {
  if (!/^(egt|kul)-[a-z0-9-]{3,60}$/.test(id)) return false;
  const s = snapshot().active.find((x) => x.id === id);
  if (!s || (s.custom?.owner ?? null) !== (owner ?? null)) return false;
  const file = path.join(dir(), `${id}.json`);
  if (!fs.existsSync(file)) return false;
  fs.renameSync(file, `${file}${ARCHIVED}`);
  writes++;
  return true;
}
