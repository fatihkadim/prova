// Yardımcı ajanların ortak çalıştırıcısı: prompt → LLM → JSON → zod doğrulama → (gerekirse) 1 kez yeniden dene.
// Ajanlar ana akışı asla bozmaz: başarısız olursa { ok: false } döner, çağıran ajansız devam eder.
import type { z } from "zod";
import { completeWithTimeout, getLLMProvider, type LLMMessage, type LLMProvider, type LLMPurpose } from "@/lib/llm/client";
import { extractJson } from "@/lib/schemas";

export interface AgentRequest<S extends z.ZodType> {
  purpose: LLMPurpose;
  model: string;
  system: string;
  messages?: LLMMessage[];
  schema: S;
  timeoutMs: number;
  /** Mock sağlayıcı için yapılandırılmış bağlam (lib/agents/mock.ts). */
  hint?: unknown;
  /** Geçersiz JSON'da toplam deneme sayısı (varsayılan 2). Zaman aşımında tekrar denenmez. */
  attempts?: number;
}

export type AgentResult<T> = { ok: true; data: T; attempts: number } | { ok: false; reason: "timeout" | "invalid" | "error"; attempts: number };

export async function runAgent<S extends z.ZodType>(req: AgentRequest<S>, provider: LLMProvider = getLLMProvider()): Promise<AgentResult<z.output<S>>> {
  const max = Math.max(1, req.attempts ?? 2);
  let reason: "timeout" | "invalid" | "error" = "error";
  for (let attempt = 1; attempt <= max; attempt++) {
    try {
      const raw = await completeWithTimeout(
        {
          purpose: req.purpose,
          model: req.model,
          system: req.system,
          messages: req.messages?.length ? req.messages : [{ role: "user", content: "Cevabını yalnızca JSON olarak ver." }],
          timeoutMs: req.timeoutMs,
          hint: req.hint,
        },
        provider,
      );
      let json: unknown;
      try {
        json = extractJson(raw);
      } catch {
        reason = "invalid";
        continue;
      }
      const parsed = req.schema.safeParse(json);
      if (parsed.success) return { ok: true, data: parsed.data, attempts: attempt };
      reason = "invalid";
    } catch (e) {
      reason = e instanceof Error && e.name === "LLMTimeoutError" ? "timeout" : "error";
      if (reason === "timeout") return { ok: false, reason, attempts: attempt };
    }
  }
  return { ok: false, reason, attempts: max };
}

/** Prompt'a konacak kullanıcı kaynaklı tek satırlık metin: satır sonu ve kontrol karakterleri temizlenir, kısaltılır. */
export function oneLine(text: string, max = 300): string {
  return text.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Diyalogu ajanlara verilecek numaralı düz metne çevirir ("[3] Siz: …"). */
export function transcriptText(lines: { speaker: "user" | "character"; text: string }[], characterName: string, max = 60): string {
  const recent = lines.slice(-max);
  const offset = lines.length - recent.length;
  return recent.map((l, i) => `[${offset + i + 1}] ${l.speaker === "user" ? "Kullanıcı" : characterName}: ${oneLine(l.text, 600)}`).join("\n");
}
