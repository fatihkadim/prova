"use client";

export type LoopStatus = "hazir" | "dinliyor" | "dusunuyor" | "konusuyor" | "bitiyor";

const TEXT: Record<LoopStatus, { title: (name: string) => string; sub: (name: string) => string; tone: string }> = {
  hazir: { title: () => "Hazır", sub: () => "Başlamak için konuşun", tone: "bg-petrol-soft" },
  dinliyor: { title: () => "Sıra sizde · dinliyor", sub: (n) => `Konuşabilirsiniz. Bitirince daireye basın ya da susun; ${n} cevap verecek.`, tone: "bg-coral" },
  dusunuyor: { title: (n) => `${n} düşünüyor`, sub: (n) => `${n} cevap hazırlıyor…`, tone: "bg-amber-500" },
  konusuyor: { title: (n) => `${n} konuşuyor`, sub: () => "Dinleyin. Sözünü kesersen araya girme sayılır.", tone: "bg-petrol" },
  bitiyor: { title: () => "Konuşma bitti", sub: () => "Karne hazırlanıyor…", tone: "bg-petrol" },
};

/**
 * Dinleme dairesi. Basılabilir:
 * - mikrofon dinlerken basınca söz biter (karakter cevap verir),
 * - mikrofon kapalıyken basınca dinleme başlar (karakter konuşuyorsa susar).
 */
export function ListeningIndicator({ status, characterName, firstTurn = false, micOpen = true, onPress }: {
  status: LoopStatus; characterName: string; /** Henüz kimse konuşmadı ve ilk söz kullanıcıda. */ firstTurn?: boolean;
  /** Mikrofon şu an dinliyor mu. */ micOpen?: boolean; onPress?: () => void;
}) {
  const waitingPress = !micOpen && status !== "bitiyor";
  const listening = micOpen && status === "dinliyor";
  const t = TEXT[status];
  const opening = firstTurn && listening;
  const tone = waitingPress && status === "dinliyor" ? "bg-fg" : t.tone;
  const title = opening
    ? "Mikrofon açık · konuşmayı siz başlatın"
    : waitingPress && status === "dinliyor"
      ? "Sıra sizde · konuşmak için daireye basın"
      : t.title(characterName);
  const sub = opening
    ? `Kendinizi tanıtın; bitirince daireye basın.`
    : waitingPress && status === "dinliyor"
      ? "Mikrofon kapalı. Basınca dinlemeye başlar; bitirince yine basın."
      : waitingPress && status === "konusuyor"
        ? "Dinleyin. Söz almak için daireye basın."
        : t.sub(characterName);
  const label = listening ? "Konuşmamı bitir" : waitingPress ? "Dinlemeye başla" : undefined;
  return (
    <div className="flex items-center justify-center gap-4 py-2" data-testid="loop-status" data-status={status} data-mic={micOpen ? "acik" : "kapali"} aria-live="polite">
      <button
        type="button"
        onClick={onPress}
        disabled={!onPress || !label}
        aria-label={label ?? t.title(characterName)}
        title={label}
        data-testid="listen-button"
        className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-transform ${tone} ${listening ? "ring-8 ring-coral/20" : ""} ${label && onPress ? "cursor-pointer hover:scale-105 active:scale-95" : "cursor-default"}`}
      >
        {listening && <span className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-coral/30" />}
        {listening && <span aria-hidden className="relative h-4 w-4 rounded-sm bg-bg" />}
        {waitingPress && (
          <svg aria-hidden viewBox="0 0 24 24" className="relative h-6 w-6 fill-current text-bg">
            <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" />
          </svg>
        )}
      </button>
      <div>
        <p className="text-lg font-bold">{title}</p>
        <p className="text-sm text-muted">{sub}</p>
      </div>
    </div>
  );
}

export function AutoListenToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="chip cursor-pointer select-none"
      title="Açıkken karakter susunca mikrofon kendiliğinden dinler. Kapalıyken yalnızca dinleme dairesine basınca dinler; bitirince yine basarsınız."
      data-testid="auto-listen-toggle"
      data-no-progress
    >
      <span className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors duration-300 ${on ? "bg-fg" : "bg-fg/20"}`} aria-hidden>
        <span className={`inline-block h-3 w-3 rounded-full bg-bg transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${on ? "translate-x-3.5" : "translate-x-0.5"}`} />
      </span>
      Otomatik dinleme: {on ? "Açık" : "Kapalı"}
    </button>
  );
}
