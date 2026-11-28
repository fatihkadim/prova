"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type PermState = "bekliyor" | "verildi" | "reddedildi";

export function PermissionGate({ scenarioId, needsCamera, defaultInputMode }: { scenarioId: string; needsCamera: boolean; defaultInputMode: "voice" | "text" }) {
  const router = useRouter();
  const [mic, setMic] = useState<PermState>("bekliyor");
  const [cam, setCam] = useState<PermState>("bekliyor");

  async function ask(kind: "audio" | "video") {
    try {
      const s = await navigator.mediaDevices.getUserMedia(kind === "audio" ? { audio: true } : { video: true });
      s.getTracks().forEach((t) => t.stop());
      (kind === "audio" ? setMic : setCam)("verildi");
    } catch {
      (kind === "audio" ? setMic : setCam)("reddedildi");
    }
  }

  // Kamera isteğe bağlı: izin yoksa oturum yine başlar, yalnızca göz teması ölçülmez.
  const camDecided = !needsCamera || cam !== "bekliyor";
  const voiceReady = mic === "verildi" && camDecided;
  const voiceUrl = `/session/${scenarioId}?giris=ses${needsCamera && cam === "verildi" ? "&kamera=1" : ""}`;

  return (
    <div className="card flex flex-col gap-3 p-5">
      <button className="btn-outline" onClick={() => ask("audio")} data-testid="perm-mic" disabled={mic === "verildi"}>
        {mic === "verildi" ? "✓ Mikrofon izni verildi" : "Mikrofon izni ver"}
      </button>
      {needsCamera && (
        <>
          <button className="btn-outline" onClick={() => ask("video")} data-testid="perm-cam" disabled={cam === "verildi"}>
            {cam === "verildi" ? "✓ Kamera izni verildi" : "Kamera izni ver"}
          </button>
          {cam === "bekliyor" && (
            <button className="text-xs text-muted underline" onClick={() => setCam("reddedildi")} data-testid="skip-cam">
              Kamerasız devam et (göz teması ölçülmez)
            </button>
          )}
          {cam === "reddedildi" && <p className="text-sm text-muted">Kamera kullanılmayacak; göz teması karnede “ölçülmedi” görünür.</p>}
        </>
      )}
      {mic === "reddedildi" && <p className="text-sm text-red-700">Mikrofon izni alınamadı. Yazılı modla devam edebilirsiniz.</p>}
      <button className="btn-primary" data-testid="start-voice" disabled={!voiceReady} onClick={() => router.push(voiceUrl)}>
        Başla
      </button>
      <button
        className={defaultInputMode === "text" ? "btn-primary" : "btn-outline"}
        data-testid="start-text"
        onClick={() => router.push(`/session/${scenarioId}?giris=yazi`)}
      >
        Yazılı modla başla
      </button>
    </div>
  );
}
