import Link from "next/link";
import type { Scenario } from "@/lib/types";
import { DIFFICULTY_LABEL } from "@/lib/labels";

const TONE = { sakin: "bg-teal-100 text-teal-900", endiseli: "bg-amber-100 text-amber-900", ofkeli: "bg-red-100 text-red-800" } as const;

export function ScenarioCard({ scenario }: { scenario: Scenario }) {
  const who = scenario.character ? `${scenario.character.name}, ${scenario.character.age} · hastanın ${scenario.character.relation}` : scenario.framework === "STAR" ? "Mülakat · STAR" : "Mülakat · kısa sunum";
  return (
    <Link
      href={`/case/${scenario.id}`}
      data-testid={`scenario-${scenario.id}`}
      className="card block p-5 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold">
        <span className={`rounded-full px-2 py-0.5 ${TONE[scenario.difficulty]}`}>{DIFFICULTY_LABEL[scenario.difficulty]}</span>
        <span className="rounded-full bg-cream px-2 py-0.5 text-muted">{scenario.durationMin} dk</span>
      </div>
      <h3 className="text-lg font-bold text-ink">{scenario.title}</h3>
      <p className="mt-1 text-sm text-muted">{who}</p>
    </Link>
  );
}
