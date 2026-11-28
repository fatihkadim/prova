"use client";
import { useEffect, useRef } from "react";

export type CameraState = "yukleniyor" | "aktif" | "hata";

/** Sahne modunda sağ üstteki kamera önizlemesi + göz teması göstergesi. Kare kaydedilmez. */
export function CameraPreview({ stream, state, ratio }: { stream: MediaStream | null; state: CameraState; ratio: number | null }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v || !stream) return;
    v.srcObject = stream;
    void v.play().catch(() => undefined);
  }, [stream]);

  const looking = ratio !== null && ratio >= 0.5;
  const label =
    state === "yukleniyor" ? "Yüz takibi yükleniyor…"
    : state === "hata" ? "Göz teması ölçülemiyor"
    : ratio === null ? "Yüz aranıyor…"
    : looking ? "Kameraya bakıyorsunuz" : "Kameraya bakın";
  const dot = state !== "aktif" || ratio === null ? "bg-slate-400" : looking ? "bg-emerald-500" : "bg-amber-500";

  return (
    <div className="card overflow-hidden" data-testid="camera-preview">
      <video ref={ref} muted playsInline className="aspect-video w-full -scale-x-100 bg-slate-900 object-cover" />
      <div className="flex items-center gap-2 px-3 py-2 text-sm" role="status" data-testid="gaze-indicator">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} aria-hidden />
        <span>{label}</span>
      </div>
    </div>
  );
}
