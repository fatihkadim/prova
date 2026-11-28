// İstemci bileşenlerinin de kullandığı saf yardımcılar (dosya sistemi yok).
import type { CounterpartId } from "@/lib/types";

/** Seçilen karşı kişiyle senaryo kimliği: "zk-kritik-baba~erkek". */
export function scenarioIdFor(baseId: string, counterpartId: CounterpartId): string {
  return `${baseId}~${counterpartId}`;
}

/** Eğitmen senaryolarının kimlik öneki: hazır senaryolarla asla çakışmaz. */
export const CUSTOM_PREFIX = "egt-";
/** Kullanıcının kendi oluşturduğu (yalnızca kendisine görünen) senaryoların kimlik öneki. */
export const USER_PREFIX = "kul-";
export const isCustomId = (id: string) => id.startsWith(CUSTOM_PREFIX) || id.startsWith(USER_PREFIX);
