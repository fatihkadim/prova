"use client";

export type LoopStatus = "hazir" | "dinliyor" | "dusunuyor" | "konusuyor" | "bitiyor";

const TEXT: Record<LoopStatus, { title: string; sub: (name: string) => string; tone: string }> = {
  hazir: { title: "Hazır", sub: () => "Başlamak için konuşun", tone: "bg-petrol-soft" },
  dinliyor: { title: "Dinliyor", sub: (n) => `Konuşabilirsin · sustuğunda ${n} cevap verecek`, tone: "bg-coral" },
  dusunuyor: { title: "Düşünüyor", sub: (n) => `${n} cevap hazırlıyor…`, tone: "bg-amber-500" },
  konusuyor: { title: "Konuşuyor", sub: (n) => `${n} konuşuyor — sözünü kesersen araya girme sayılır`, tone: "bg-petrol" },
  bitiyor: { title: "Karne hazırlanıyor", sub: () => "Konuşma analiz ediliyor…", tone: "bg-petrol" },
};

export function ListeningIndicator({ status, characterName }: { status: LoopStatus; characterName: string }) {
  const t = TEXT[status];
  return (
    <div className="flex items-center justify-center gap-4 py-2" data-testid="loop-status" data-status={status}>
      <span className={`relative flex h-14 w-14 items-center justify-center rounded-full ${t.tone} ${status === "dinliyor" ? "ring-8 ring-coral/20" : ""}`}>
        {status === "dinliyor" && <span className="absolute inset-0 animate-ping rounded-full bg-coral/30" />}
      </span>
      <div>
        <p className="text-lg font-bold">{t.title}</p>
        <p className="text-sm text-muted">{t.sub(characterName)}</p>
      </div>
    </div>
  );
}
