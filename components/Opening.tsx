/** Gezinen düğmenin içinde, yeni sayfa açılana kadar gösterilen etiket. */
export function Opening({ label = "Açılıyor…" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2" data-testid="opening">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
      {label}
    </span>
  );
}
