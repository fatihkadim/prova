// E2E öncesi: test cihazı için açık rızayı E2E veritabanına yazar. Böylece prova sayfaları rıza ekranına
// yönlenmez (rıza ekranının kendisi ayrı bir testte, çerezsiz bağlamda denenir).
import { rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { E2E_DATA_KEY, E2E_DB_PATH, E2E_DEVICE_ID } from "./env";

export default async function globalSetup() {
  process.env.DB_PATH = E2E_DB_PATH;
  process.env.DATA_ENCRYPTION_KEY = E2E_DATA_KEY;
  const { recordConsent } = await import("@/lib/privacy/consent");
  const { ownerHash } = await import("@/lib/privacy/crypto");
  const { closeAllDbs } = await import("@/lib/db");
  recordConsent(ownerHash(E2E_DEVICE_ID), { processing: true, transfer: true });
  closeAllDbs();
  // Önceki çalıştırmaların ürettiği kişisel senaryolar birikince kişi başı 10 senaryo sınırı doluyor ve
  // "kendi senaryom" testleri kırılıyordu: testlere ayrılmış geçici klasör her çalıştırmada boşaltılır (playwright.config.ts ile aynı yol).
  rmSync(path.join(os.tmpdir(), "prova-senaryolar-e2e"), { recursive: true, force: true });
}
