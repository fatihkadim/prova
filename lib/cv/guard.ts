// CvPlanSchema'nın (plan.ts) bağımlılıksız eşi: istemci yalnızca sekmedeki planı doğrulamak için zod'u (~80 KB) yüklemesin.
// Kurallar plan.ts ile aynı; tests/unit/cv-guard.test.ts ikisinin aynı sonucu verdiğini denetler.
import type { CvPlan } from "./plan";

function line(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s.length >= 1 && s.length <= max ? s : null;
}

function lines(v: unknown, max: number, min: number, maxItems: number): string[] | null {
  if (!Array.isArray(v) || v.length < min || v.length > maxItems) return null;
  const out: string[] = [];
  for (const item of v) {
    const s = line(item, max);
    if (s === null) return null;
    out.push(s);
  }
  return out;
}

export function parseCvPlan(v: unknown): CvPlan | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const headline = line(o.headline, 240);
  const highlights = lines(o.highlights, 200, 1, 8);
  const questions = lines(o.questions, 240, 3, 8);
  const opening = line(o.opening, 400);
  if (headline === null || highlights === null || questions === null || opening === null) return null;
  return { headline, highlights, questions, opening };
}
