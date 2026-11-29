// E2E sunucusu ile global kurulumun paylaştığı ayarlar: ayrı veritabanı, sabit test anahtarı, sabit test cihazı.
import os from "node:os";
import path from "node:path";
import { COOKIE_NOTICE_KEY, COOKIE_NOTICE_VERSION } from "../../lib/legal/cookies";
import { TOUR_IDS, tourKey } from "../../lib/tour/keys";

export const E2E_DB_PATH = path.join(os.tmpdir(), "prova-db-e2e", "e2e.db");
/** Yalnızca E2E'nin geçici veritabanı için; gerçek anahtar değildir. */
export const E2E_DATA_KEY = Buffer.alloc(32, 9).toString("base64");
/** Testlerdeki tarayıcının cihaz çerezi; global kurulum bu cihaz için açık rızayı önceden kaydeder. */
export const E2E_DEVICE_ID = "e2e-test-cihazi-0000000001";

/** Test tarayıcısında çerez bilgilendirmesi ve tur daveti "görüldü" sayılır; ekranın altına binip tıklamaları engellemesinler. */
export function e2eSeenOrigins(baseURL = "http://localhost:3100") {
  return [{ origin: baseURL, localStorage: [{ name: COOKIE_NOTICE_KEY, value: COOKIE_NOTICE_VERSION }, { name: "prova-onayla-gonder", value: "0" }, ...TOUR_IDS.map((id) => ({ name: tourKey(id), value: "1" }))] }];
}
