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
    <div className="card p-4" data-testid="counterpart-picker">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Karşınızdaki kişi</p>
      <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Karşınızdaki kişi">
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
              className={`flex items-center gap-3 rounded-2xl border p-2 text-left transition-colors ${active ? "border-fg bg-glass-strong" : "border-glass-border opacity-70 hover:opacity-100"}`}
            >
              <CharacterAvatar name={o.name} avatar={o.avatar} emotion={base.character ? start : "sakin"} alt={o.name} className="h-11 w-11 shrink-0 ring-1 ring-glass-border" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{active ? "✓ " : ""}{o.name}{age ? `, ${age}` : ""}</span>
                <span className="block text-xs text-muted">{o.label}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
