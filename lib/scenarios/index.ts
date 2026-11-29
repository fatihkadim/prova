// Senaryo kataloğu: hazır senaryolar (JSON) + eğitmenin senaryo üretici ajanla eklediği senaryolar (custom.ts).
// Yalnızca sunucuda içe aktarılır (custom.ts dosya sistemi kullanır); istemci bileşenleri ./ids'i kullanır.
import type { Counterpart, Mode, Scenario } from "@/lib/types";
import { ScenarioSchema } from "./schema";
import { findCustomScenario, loadCustomScenarios } from "./custom";
import { scenarioIdFor } from "./ids";
import zkKritikBaba from "./zk-kritik-baba.json";
import zkOfkeliOgul from "./zk-ofkeli-ogul.json";
import sahneTanit from "./sahne-tanit.json";
import sahneStar from "./sahne-star.json";
import sahneCv from "./sahne-cv.json";
import satisB2bYazilim from "./satis-b2b-yazilim.json";
import trBayramHaber from "./tr-bayram-haber.json";
import trGaleriPazarlik from "./tr-galeri-pazarlik.json";
import telKlinikArama from "./tel-klinik-arama.json";
import telTeslimatGecikme from "./tel-teslimat-gecikme.json";

// Senaryolar modül yüklenirken doğrulanır: bozuk JSON uygulamayı hemen düşürür.
export const SCENARIOS: Scenario[] = [zkKritikBaba, zkOfkeliOgul, trBayramHaber, sahneTanit, sahneStar, sahneCv, satisB2bYazilim, trGaleriPazarlik, telTeslimatGecikme, telKlinikArama].map(
  (s) => ScenarioSchema.parse(s) as Scenario,
);

export { ScenarioSchema } from "./schema";
export { scenarioIdFor } from "./ids";

/** Seçeneği senaryoya uygular: ad, yaş, akrabalık, görsel, ses ve gerekiyorsa vaka özeti değişir. */
export function applyCounterpart(base: Scenario, o: Counterpart): Scenario {
  const c = base.character;
  return {
    ...base,
    id: scenarioIdFor(base.id, o.id),
    baseId: base.id,
    counterpartId: o.id,
    brief: o.brief ?? base.brief,
    character: c
      ? { ...c, name: o.name, age: o.age ?? c.age, relation: o.relation ?? c.relation, avatar: o.avatar, voice: o.voice }
      : undefined,
    interviewer: c ? undefined : { name: o.name, title: o.relation, avatar: o.avatar, voice: o.voice },
  };
}

/**
 * Senaryoyu kimliğinden bulur. "temel~kadin" / "temel~erkek" biçimi seçilen karşı kişiyle senaryoyu döner;
 * eski kayıtlar ve bağlantılar için yalın kimlik temel senaryoyu döner.
 */
export function getScenario(id: string): Scenario | undefined {
  const [baseId, cp, ...rest] = id.split("~");
  // Silinmiş eğitmen senaryoları listelenmez ama eski karneler açılabilsin diye bulunur.
  const base = SCENARIOS.find((s) => s.id === baseId) ?? findCustomScenario(baseId ?? "");
  if (!base || rest.length) return undefined;
  if (cp === undefined) return base;
  const option = base.counterparts?.find((o) => o.id === cp);
  return option ? applyCounterpart(base, option) : undefined;
}

/**
 * Kullanıcının kendi senaryosu yalnızca sahibine açılır (vaka ve prova sayfaları). Diğer bütün senaryolar herkese açık.
 * owner: isteği yapan cihazın özeti (Viewer.owner).
 */
export function canUseScenario(s: Scenario, owner: string | null): boolean {
  return !s.custom?.owner || s.custom.owner === owner;
}

/** Seçim yapılmamışsa (yalın kimlik) ilk seçeneği uygular; seçeneği olmayan senaryoyu olduğu gibi döner. */
export function withDefaultCounterpart(s: Scenario): Scenario {
  if (s.counterpartId || !s.counterparts?.length) return s;
  return applyCounterpart(s, s.counterparts[0]!);
}

/** Bütün temel senaryolar: hazırlar önce, sonra eğitmen senaryoları (eskiden yeniye). */
export function allScenarios(): Scenario[] {
  return [...SCENARIOS, ...loadCustomScenarios()];
}

export function scenariosByMode(mode: Mode): Scenario[] {
  return allScenarios().filter((s) => s.mode === mode);
}

export function startMood(s: Scenario): number {
  return s.character?.startMood ?? (s.mode === "sahne" ? 70 : 50);
}

/** Karakterin ekranda görünen adı (Sahne modunda mülakatçı). */
export function characterName(s: Scenario): string {
  return s.character?.name ?? s.interviewer?.name ?? "Mülakatçı";
}
