import type { Suggestion } from "@/lib/types";

export function SuggestionCard({ suggestions }: { suggestions: Suggestion[] }) {
  return (
    <div className="card p-5" data-testid="suggestions">
      <h2 className="font-bold">Şöyle söyleyebilirdin</h2>
      {suggestions.length === 0 && <p className="mt-3 text-sm text-muted">Öneri yok.</p>}
      <ul className="mt-3 flex flex-col gap-5">
        {suggestions.map((s, i) => (
          <li key={i}>
            <p className="text-red-700 line-through decoration-1">“{s.original}”</p>
            <p className="mt-1 font-semibold text-emerald-800">→ “{s.better}”</p>
            <p className="mt-1 text-sm text-muted">{s.why}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
