import { describe, expect, it } from "vitest";
import { extractText, getDocumentProxy } from "unpdf";
import { reportPdf } from "@/lib/export/report";
import { getScenario } from "@/lib/scenarios";
import type { Session } from "@/lib/types";
import demo from "@/data/demo/demo.json";

const session = demo as unknown as Session;

async function pdfText(bytes: Uint8Array) {
  const doc = await getDocumentProxy(bytes);
  const { text, totalPages } = await extractText(doc, { mergePages: true });
  return { text: text.replace(/\s+/g, " "), totalPages };
}

describe("reportPdf", () => {
  it("demo karnesi: başlık, özet, adımlar ve öneriler PDF'te yer alır", async () => {
    const scenario = getScenario(session.scenarioId);
    const bytes = await reportPdf({ session, scenario, evaluation: session.evaluation, self: 3 });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const { text, totalPages } = await pdfText(bytes);
    expect(totalPages).toBeGreaterThanOrEqual(1);
    expect(text).toContain("Karne");
    if (scenario) expect(text).toContain(scenario.title);
    expect(text).toContain("SPIKES ADIMLARI");
    expect(text).toContain(session.evaluation.spikes![0]!.label);
    expect(text).toContain("senin hissin");
    expect(text).toContain("ÖLÇÜMLER");
    if (session.evaluation.suggestions[0]) expect(text).toContain("ŞÖYLE DE SÖYLEYEBİLİRDİNİZ");
  });

  it("öz değerlendirme verilmezse PDF'te yer almaz; boş değerlendirmede çökmez", async () => {
    const empty = { ...session, dialogue: [], evaluation: { framework: "SUNUM" as const, strengths: [], suggestions: [], summary: "" } };
    const { text } = await pdfText(await reportPdf({ session: empty, evaluation: empty.evaluation }));
    expect(text).not.toContain("senin hissin");
    expect(text).toContain("ÖLÇÜMLER");
  });
});
