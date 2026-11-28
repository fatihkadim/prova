"use client";
import { useSelfRating } from "@/lib/self-rating-store";

/**
 * Karnenin ayrıntılarını (SPIKES adımları, metrikler, transkript) öz değerlendirme
 * cevaplanana kadar gizler; böylece kullanıcı puanı görmeden kendi hissini verir.
 */
export function SurveyGate({ sessionId, enabled, children }: { sessionId: string; enabled: boolean; children: React.ReactNode }) {
  const [self] = useSelfRating(sessionId);
  if (enabled && self === null) {
    return (
      <p className="mt-6 rounded-2xl border border-dashed border-glass-border p-6 text-center text-sm text-muted" data-testid="survey-gate">
        Karnenin ayrıntılarını görmek için önce yukarıdaki soruyu cevaplayın.
      </p>
    );
  }
  return <>{children}</>;
}
