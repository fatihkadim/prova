import Link from "next/link";
import type { Scenario } from "@/lib/types";
import { DIFFICULTY_LABEL, characterRole } from "@/lib/labels";
import { contextOf, userType } from "@/lib/scenarios/contexts";

const DOT = { sakin: "bg-teal-400", endiseli: "bg-amber-400", ofkeli: "bg-red-500" } as const;

export function ScenarioCard({ scenario }: { scenario: Scenario }) {
  const iv = !scenario.character && scenario.counterparts?.length === 1 ? scenario.counterparts[0] : null;
  const who = scenario.character ? `${scenario.character.name}, ${scenario.character.age} · ${characterRole(scenario)}` : iv ? `${iv.name} · ${iv.relation ?? "Mülakatçı"}` : characterRole(scenario);
  return (
    <Link
      href={`/case/${scenario.id}`}
      data-testid={`scenario-${scenario.id}`}
      className="card tilt group flex h-full flex-col p-6"
    >
      <div className="flex items-center gap-2">
        <span className="chip">
          <span className={`h-1.5 w-1.5 rounded-full ${DOT[scenario.difficulty]}`} />
          {DIFFICULTY_LABEL[scenario.difficulty]}
        </span>
        <span className="chip text-muted">{scenario.durationMin} dk</span>
        {(scenario.counterparts?.length ?? 0) > 1 && <span className="chip text-muted" data-testid="counterpart-chip">Kadın / Erkek</span>}
        {scenario.custom?.owner ? (
          <span className="chip bg-coral/15 text-fg" data-testid="mine-chip" title={userType(contextOf(scenario))?.title}>Senin senaryon</span>
        ) : scenario.custom ? (
          <span className="chip text-muted" data-testid="custom-chip" title={`${scenario.custom.createdBy} hazırladı`}>Eğitmen senaryosu</span>
        ) : null}
      </div>
      <h3 className="mt-6 text-xl font-semibold text-fg">{scenario.title}</h3>
      <p className="mt-1 text-sm text-muted">{who}</p>
      {!scenario.character && scenario.question ? (
        <p className="mt-4 border-l-2 border-fg/30 pl-3 text-sm italic leading-relaxed text-fg/80" data-testid="character-quote">
          “{scenario.question}”
        </p>
      ) : scenario.character?.quote ? (
        <p className="mt-4 border-l-2 border-fg/30 pl-3 text-sm italic leading-relaxed text-fg/80" data-testid="character-quote">
          “{scenario.character.quote}”
        </p>
      ) : scenario.character?.backstory ? (
        <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-fg/80" data-testid="character-backstory">
          {scenario.character.backstory}
        </p>
      ) : null}
      <span className="mt-auto pt-6 inline-flex items-center gap-1.5 text-sm font-medium text-fg">
        Provaya başla
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:translate-x-1.5">
          <path d="M5 12h14M13 5l7 7-7 7" />
        </svg>
      </span>
    </Link>
  );
}
