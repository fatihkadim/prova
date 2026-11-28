// Karne mührü: /api/evaluate'in ürettiği değerlendirme, kaydedilirken (/api/sessions) değiştirilmemiş olmalı.
// Değerlendirme tarayıcı üzerinden geri gelir; sunucu onu (senaryo + maskeli konuşma ile birlikte) HMAC ile mühürler,
// kayıtta mühür yeniden hesaplanır. Böylece öğrenci kendine elle yazılmış bir karne kaydedemez.
// Sınır: konuşmanın kendisi de istemciden gelir; mühür "bu karne, bu konuşmanın sunucu değerlendirmesidir" der.
import { createHmac, timingSafeEqual } from "node:crypto";
import { deriveKey } from "@/lib/privacy/crypto";

/** Anahtarları sıralı, kararlı JSON (aynı veri her zaman aynı metni verir). */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? "null" : canonicalJson(x))).join(",")}]`;
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o).filter((k) => o[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
}

type Line = { speaker?: unknown; text: string };

function digest(scenarioId: string, dialogue: Line[], evaluation: unknown): Buffer {
  const material = canonicalJson([scenarioId, dialogue.map((l) => [String(l.speaker ?? ""), l.text]), evaluation]);
  return createHmac("sha256", deriveKey("karne-muhru")).update(material).digest();
}

export function sealEvaluation(scenarioId: string, dialogue: Line[], evaluation: unknown): string {
  return digest(scenarioId, dialogue, evaluation).toString("base64url");
}

export function verifySeal(seal: string | null | undefined, scenarioId: string, dialogue: Line[], evaluation: unknown): boolean {
  if (typeof seal !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(seal)) return false;
  const want = digest(scenarioId, dialogue, evaluation);
  const got = Buffer.from(seal, "base64url");
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Yanıt başlığı: değerlendirme gövdesi değişmesin diye mühür başlıkta taşınır. */
export const SEAL_HEADER = "x-prova-karne-muhru";
