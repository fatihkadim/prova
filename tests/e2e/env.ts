// E2E sunucusu ile global kurulumun paylaştığı ayarlar: ayrı veritabanı, sabit test anahtarı, sabit test cihazı.
import os from "node:os";
import path from "node:path";

export const E2E_DB_PATH = path.join(os.tmpdir(), "prova-db-e2e", "e2e.db");
/** Yalnızca E2E'nin geçici veritabanı için; gerçek anahtar değildir. */
export const E2E_DATA_KEY = Buffer.alloc(32, 9).toString("base64");
/** Testlerdeki tarayıcının cihaz çerezi; global kurulum bu cihaz için açık rızayı önceden kaydeder. */
export const E2E_DEVICE_ID = "e2e-test-cihazi-0000000001";
