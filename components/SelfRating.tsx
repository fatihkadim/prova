"use client";
import { useCallback, useSyncExternalStore } from "react";
import { compareRatings } from "@/lib/self-rating";

const KEY = (id: string) => `prova-self-rating:${id}`;
const listeners = new Set<() => void>();
const memory = new Map<string, number>(); // depolama kapalıysa bu sekmede yine de çalışsın

function read(id: string): number | null {
  try {
    const v = Number(localStorage.getItem(KEY(id)));
    if (v >= 1 && v <= 5) return v;
  } catch { /* depolama kapalı */ }
  return memory.get(id) ?? null;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
}

/** Konuşma sonrası öz değerlendirme: kullanıcı 1–5 seçer, ardından sistem puanıyla karşılaştırma görür. Seçim bu tarayıcıda hatırlanır. */
export function SelfRating({ sessionId, system }: { sessionId: string; system: number }) {
  const self = useSyncExternalStore(subscribe, () => read(sessionId), () => null);

  const choose = useCallback((v: number) => {
    memory.set(sessionId, v);
    try { localStorage.setItem(KEY(sessionId), String(v)); } catch { /* yok say */ }
    listeners.forEach((l) => l());
  }, [sessionId]);

  const result = self !== null ? compareRatings(self, system) : null;

  return (
    <div className="card p-5" data-testid="self-rating">
      <h2 className="font-bold">Kendini ne kadar hazır hissettin?</h2>
      <p className="mt-1 text-sm text-muted">1 = hiç hazır değildim · 5 = tamamen hazırdım</p>
      <div className="mt-4 flex gap-2" role="radiogroup" aria-label="Hazır hissetme puanı">
        {[1, 2, 3, 4, 5].map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={self === v}
            onClick={() => choose(v)}
            data-testid={`self-rating-${v}`}
            className={`h-11 flex-1 rounded-xl text-lg font-semibold transition-colors ${self === v ? "bg-fg text-bg" : "glass text-fg hover:bg-glass-strong"}`}
          >
            {v}
          </button>
        ))}
      </div>
      {result && self !== null && (
        <div className="mt-5" data-testid="self-rating-result">
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="glass rounded-xl p-3">
              <p className="text-2xl font-semibold">{self}/5</p>
              <p className="text-xs text-muted">senin hissin</p>
            </div>
            <div className="glass rounded-xl p-3">
              <p className="text-2xl font-semibold">{system}/5</p>
              <p className="text-xs text-muted">karnenin puanı</p>
            </div>
          </div>
          <p className="mt-4 font-semibold">{result.title}</p>
          <p className="mt-1 text-sm text-muted">{result.body}</p>
        </div>
      )}
    </div>
  );
}
