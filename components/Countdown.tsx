"use client";

/** Konuşma başlamadan önce tam ekran 3-2-1 geri sayım. Sayıyı SessionRunner yönetir. */
export function Countdown({ value, characterName, firstLine }: { value: number; characterName: string; firstLine?: string }) {
  return (
    <div className="countdown-backdrop fixed inset-0 z-50 flex flex-col items-center justify-center" role="status" aria-live="assertive" data-testid="countdown">
      <p className="text-sm uppercase tracking-[0.3em] text-muted">Hazır olun</p>
      <span key={value} className="countdown-num mt-4 text-[10rem] font-semibold leading-none tabular-nums md:text-[14rem]" data-testid="countdown-value">
        {value}
      </span>
      <p className="mt-6 text-muted">{characterName} ile konuşma başlıyor</p>
      {firstLine && <p className="mt-2 text-lg font-semibold" data-testid="countdown-first">{firstLine}</p>}
    </div>
  );
}
