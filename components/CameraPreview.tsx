"use client";
import { useEffect, useRef } from "react";
import { GAZE_IMPORTANCE_LABEL, type GazeImportance } from "@/lib/scenarios/gaze-importance";

export type CameraState = "yukleniyor" | "aktif" | "hata";

/** Oturum ekranındaki kamera önizlemesi + göz teması göstergesi. Kare kaydedilmez. */
export function CameraPreview({ stream, state, ratio, nudge = false, importance = "normal" }: { stream: MediaStream | null; state: CameraState; ratio: number | null; nudge?: boolean; importance?: GazeImportance }) {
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

  const pct = ratio === null ? null : Math.round(ratio * 100);

  // Yatay kart: solda görüntü, sağda göz teması durumu (oturum ekranında sağ sütunun en üstü)
  return (
    <div className={`card relative flex items-stretch overflow-hidden transition-shadow ${nudge ? "ring-2 ring-amber-400" : ""}`} data-testid="camera-preview">
      {nudge && (
        <p className="absolute left-2 top-2 z-10 rounded-full bg-amber-400 px-3 py-1 text-xs font-semibold text-amber-950 shadow" role="status" data-testid="gaze-nudge">
          Konuşurken kameraya bakın
        </p>
      )}
      <video ref={ref} muted playsInline className="aspect-video h-40 shrink-0 -scale-x-100 bg-surface object-cover" />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 px-6 py-4">
        <h2 className="font-bold">Kamera</h2>
        <div className="flex items-center gap-2 text-sm" role="status" data-testid="gaze-indicator">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} aria-hidden />
          <span>{label}</span>
        </div>
        <p className="text-sm text-muted">
          Göz teması{" "}
          <span className="text-lg font-semibold tabular-nums text-fg">{pct === null ? "—" : `%${pct}`}</span>
          <span className="ml-2 text-xs" data-testid="gaze-importance">· {GAZE_IMPORTANCE_LABEL[importance]} · görüntü kaydedilmez</span>
        </p>
      </div>
    </div>
  );
}
