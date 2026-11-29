"use client";
// Karneyi PDF olarak indirir. Öz değerlendirme tarayıcıda tutulduğu için bağlantıya eklenir.
// Soru sorulan karnede, cevap verilene kadar (ayrıntılar gizliyken) düğme kapalıdır.
import { useSelfRating } from "@/lib/self-rating-store";

export function ReportPdfButton({ sessionId, gated, variant = "primary" }: { sessionId: string; gated: boolean; variant?: "primary" | "outline" }) {
  const [self] = useSelfRating(sessionId);
  const locked = gated && self === null;
  const cls = `${variant === "primary" ? "btn-primary" : "btn-outline"} gap-2 px-5 py-2`;
  const icon = (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
    </svg>
  );
  if (locked) {
    return (
      <button type="button" disabled className={`${cls} cursor-not-allowed opacity-50`} title="Önce kendini ne kadar hazır hissettiğini cevapla" data-testid="download-report">
        {icon}
        Karneyi PDF indir
      </button>
    );
  }
  return (
    <a href={`/api/sessions/${sessionId}/report${self ? `?self=${self}` : ""}`} download className={cls} data-testid="download-report">
      {icon}
      Karneyi PDF indir
    </a>
  );
}
