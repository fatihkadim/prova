import { describe, expect, it } from "vitest";
import { compareRatings, systemScore } from "@/lib/self-rating";
import type { Evaluation, SpikesStep } from "@/lib/types";

const found = [{ quote: "x", evidenceFound: true }];
const base: Evaluation = { framework: "SPIKES", strengths: [], suggestions: [], summary: "" };
const step = (status: SpikesStep["status"], evidence = found) => ({ key: "S", label: "", status, evidence, comment: "" }) as unknown as SpikesStep;

describe("systemScore", () => {
  it("tüm adımlar yapıldıysa 5, hiçbiri yapılmadıysa 1", () => {
    expect(systemScore({ ...base, spikes: Array(6).fill(step("yapildi")) })).toBe(5);
    expect(systemScore({ ...base, spikes: Array(6).fill(step("yapilmadi", [])) })).toBe(1);
  });

  it("kısmen yarım sayılır, kanıtsız adım sıfır sayılır", () => {
    expect(systemScore({ ...base, spikes: [step("kismen"), step("kismen")] })).toBe(3);
    expect(systemScore({ ...base, spikes: [step("yapildi", []), step("yapildi")] })).toBe(3);
  });

  it("puanlanacak adım yoksa null", () => {
    expect(systemScore(base)).toBeNull();
  });

  it("sunum yapısını da puanlar", () => {
    expect(systemScore({ ...base, framework: "SUNUM", structure: { intro: "yapildi", body: "yapildi", conclusion: "yapildi", answeredQuestion: true, comment: "" } })).toBe(5);
  });
});

describe("compareRatings", () => {
  it("farka göre farklı yorum verir", () => {
    expect(compareRatings(3, 3).title).toMatch(/doğru/);
    expect(compareRatings(5, 2).title).toMatch(/fazla güven/);
    expect(compareRatings(1, 4).title).toMatch(/çok daha iyi/);
  });
});

describe("satış karnesi", () => {
  it("satış adımları puana katılır", () => {
    const sales = (["ACILIS", "IHTIYAC", "DEGER", "ITIRAZ", "KAPANIS"] as const).map((key) => ({ key, label: key, status: "yapildi" as const, evidence: found, comment: "" }));
    expect(systemScore({ ...base, framework: "SATIS", sales })).toBe(5);
    expect(systemScore({ ...base, framework: "SATIS", sales: sales.map((x) => ({ ...x, status: "yapilmadi" as const, evidence: [] })) })).toBe(1);
  });
});
