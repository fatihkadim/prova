"use client";
import Link from "next/link";
import { useCaseVariant } from "./CaseVariantSwitch";
import type { Scenario } from "@/lib/types";
import { scenarioIdFor } from "@/lib/scenarios/ids";
import { CharacterAvatar } from "./CharacterAvatar";

/**
 * Karşınızdaki kişi: kadın (Freya sesi) ya da erkek (ElevenLabs sesi). Seçim adres çubuğuna yazılır
 * (/case/<senaryo>~kadin|erkek). Vaka sayfasında iki kişinin sayfası da hazırdır; seçim sunucuya gitmeden anında değişir
 * ve "Başla" o kişiyle açılır.
 */
export function CounterpartPicker({ base, selectedId }: { base: Scenario; selectedId: string }) {
  const variant = useCaseVariant();
  const options = base.counterparts ?? [];
  if (options.length < 2) return null;
  const start = base.character?.startEmotion ?? "sakin";
  return (
    <div className="card p-5" data-testid="counterpart-picker">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Karşınızdaki kişi</p>
      <p className="mt-1 text-sm text-muted">Sesini ve cinsiyetini seçin; konuşma bu kişiyle başlar.</p>
      <div className="mt-4 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Karşınızdaki kişi">
        {options.map((o) => {
          const active = o.id === (variant?.selected ?? selectedId);
          const href = `/case/${scenarioIdFor(base.id, o.id)}`;
          const age = o.age ?? base.character?.age;
          return (
            <Link
              key={o.id}
              href={href}
              replace
              onClick={(ev) => {
                if (!variant) return;
                ev.preventDefault();
                variant.select(o.id, href);
              }}
              scroll={false}
              role="radio"
              aria-checked={active}
              data-testid={`counterpart-${o.id}`}
              className={`flex flex-col items-center rounded-2xl border p-3 text-center transition-colors ${active ? "border-fg bg-glass-strong" : "border-glass-border opacity-70 hover:opacity-100"}`}
            >
              <CharacterAvatar name={o.name} avatar={o.avatar} emotion={base.character ? start : "sakin"} alt={o.name} className="h-16 w-16 ring-1 ring-glass-border" />
              <span className="mt-2 text-sm font-semibold">{o.name}{age ? `, ${age}` : ""}</span>
              <span className="text-xs text-muted">{o.label}</span>
              {active && <span className="mt-1 text-xs font-semibold" aria-hidden>✓ Seçili</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
