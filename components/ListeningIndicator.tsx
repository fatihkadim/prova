"use client";

export type LoopStatus = "hazir" | "dinliyor" | "dusunuyor" | "konusuyor" | "bitiyor";

const TEXT: Record<LoopStatus, { title: (name: string) => string; sub: (name: string) => string; tone: string }> = {
  hazir: { title: () => "Hazır", sub: () => "Başlamak için konuşun", tone: "bg-petrol-soft" },
  dinliyor: { title: () => "Sıra sizde · dinliyor", sub: (n) => `Konuşabilirsiniz. Sustuğunuzda ${n} cevap verecek.`, tone: "bg-coral" },
  dusunuyor: { title: (n) => `${n} düşünüyor`, sub: (n) => `${n} cevap hazırlıyor…`, tone: "bg-amber-500" },
  konusuyor: { title: (n) => `${n} konuşuyor`, sub: () => "Dinleyin. Sözünü kesersen araya girme sayılır.", tone: "bg-petrol" },
  bitiyor: { title: () => "Konuşma bitti", sub: () => "Karne hazırlanıyor…", tone: "bg-petrol" },
};

export function ListeningIndicator({ status, characterName, firstTurn = false }: {
  status: LoopStatus; characterName: string; /** Henüz kimse konuşmadı ve ilk söz kullanıcıda. */ firstTurn?: boolean;
}) {
  const t = TEXT[status];
  const opening = firstTurn && status === "dinliyor";
  return (
    <div className="flex items-center justify-center gap-4 py-2" data-testid="loop-status" data-status={status} aria-live="polite">
      <span className={`relative flex h-14 w-14 items-center justify-center rounded-full ${t.tone} ${status === "dinliyor" ? "ring-8 ring-coral/20" : ""}`}>
        {status === "dinliyor" && <span className="absolute inset-0 animate-ping rounded-full bg-coral/30" />}
      </span>
      <div>
        <p className="text-lg font-bold">{opening ? "Mikrofon açık · konuşmayı siz başlatın" : t.title(characterName)}</p>
        <p className="text-sm text-muted">
          {opening ? `Kendinizi tanıtın; ${characterName} sizi bekliyor.` : t.sub(characterName)}
        </p>
      </div>
    </div>
  );
}
