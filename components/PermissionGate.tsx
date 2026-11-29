"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startNavProgress } from "@/lib/nav-progress";
import { Opening } from "./Opening";
import { useAutoListen, useCoachPref, useConfirmSend, writeAutoListen, writeCoachPref, writeConfirmSend } from "@/lib/auto-listen";

type PermState = "bekliyor" | "verildi" | "reddedildi";
type Kind = "audio" | "video";

/**
 * Sesli prova için yalnızca mikrofon izni zorunludur. Kamera isteğe bağlıdır: verilirse oturum
 * ?kamera=1 ile açılır ve göz teması ölçülür, verilmezse göz teması "ölçülmedi" olur.
 * Yazılı mod izinsiz yedek yol olarak kalır.
 */
export function PermissionGate({ scenarioId, defaultInputMode }: { scenarioId: string; defaultInputMode: "voice" | "text" }) {
  const router = useRouter();
  const [mic, setMic] = useState<PermState>("bekliyor");
  const [cam, setCam] = useState<PermState>("bekliyor");
  const [busy, setBusy] = useState(false);
  // Oturum sayfası açılana kadar basılan düğme "Açılıyor…" der (ilk açılışta derleme birkaç sn sürebilir)
  const [going, setGoing] = useState<"ses" | "yazi" | null>(null);
  const [navPending, startTransition] = useTransition();
  const opening = navPending && going !== null;
  const go = (which: "ses" | "yazi", url: string) => {
    setGoing(which);
    startNavProgress();
    startTransition(() => router.push(url));
  };

  // Daha önce verilmiş/reddedilmiş izinleri baştan göster (tarayıcı destekliyorsa).
  // Kamera isteğe bağlı: daha önce izin verilmiş olsa bile kendiliğinden işaretlenmez, kullanıcı açarsa açılır.
  // Yalnız reddedilmişse bunu baştan söyleriz.
  useEffect(() => {
    const q = (name: string, set: (s: PermState) => void, prefillGranted: boolean) =>
      navigator.permissions
        ?.query({ name: name as PermissionName })
        .then((p) => {
          if (p.state === "granted" && prefillGranted) set("verildi");
          else if (p.state === "denied") set("reddedildi");
        })
        .catch(() => {});
    q("microphone", setMic, true);
    q("camera", setCam, false);
  }, []);

  async function ask(kinds: Kind[]) {
    setBusy(true);
    const setters = { audio: setMic, video: setCam };
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: kinds.includes("audio"), video: kinds.includes("video") });
      s.getTracks().forEach((t) => t.stop());
      kinds.forEach((k) => setters[k]("verildi"));
    } catch {
      // İkisi birlikte istendiyse hangisinin reddedildiğini ayrı ayrı dene.
      if (kinds.length > 1) {
        for (const k of kinds) {
          try {
            const s = await navigator.mediaDevices.getUserMedia(k === "audio" ? { audio: true } : { video: true });
            s.getTracks().forEach((t) => t.stop());
            setters[k]("verildi");
          } catch {
            setters[k]("reddedildi");
          }
        }
      } else {
        kinds.forEach((k) => setters[k]("reddedildi"));
      }
    } finally {
      setBusy(false);
    }
  }

  const coach = useCoachPref();
  const autoListen = useAutoListen();
  const confirmSend = useConfirmSend();
  const ready = mic === "verildi";
  const pending = (["audio", "video"] as Kind[]).filter((k) => (k === "audio" ? mic : cam) !== "verildi");
  const denied = mic === "reddedildi" || cam === "reddedildi";

  return (
    <div className="card flex flex-col gap-4 p-5" data-testid="permission-gate">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Prova ayarları</p>
        <p className="mt-1 text-sm text-muted">Sesli prova için mikrofon gerekli. Kamera isteğe bağlı; açarsanız göz temasınız da ölçülür.</p>
      </div>

      <div className="flex flex-col gap-2">
        <PermRow testId="perm-mic" label="Mikrofon" state={mic} disabled={busy} onClick={() => ask(["audio"])} icon={
          <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4" /></>
        } />
        <PermRow testId="perm-cam" label="Kamera (isteğe bağlı)" state={cam} disabled={busy} toggleable onClick={() => (cam === "verildi" ? setCam("bekliyor") : ask(["video"]))} icon={
          <><path d="M23 7l-7 5 7 5V7z" /><rect x="1" y="5" width="15" height="14" rx="2" /></>
        } />
      </div>

      <div className="flex flex-col gap-2" data-testid="practice-prefs">
        <SwitchRow
          testId="coach-toggle"
          label="Canlı koç"
          detail={coach ? "Açık · adımlar, sıradaki hamle ve anlık uyarılar görünür" : "Kapalı · prova sırasında ipucu gösterilmez"}
          on={coach}
          onChange={writeCoachPref}
        />
        <SwitchRow
          testId="auto-listen-toggle"
          label="Otomatik dinleme"
          detail={autoListen ? "Açık · karakter susunca mikrofon kendiliğinden dinler" : "Kapalı · konuşmak için dinleme dairesine basarsınız"}
          on={autoListen}
          onChange={writeAutoListen}
        />
        <SwitchRow
          testId="confirm-send-toggle"
          label="Göndermeden önce onayla"
          detail={confirmSend ? "Açık · söyledikleriniz ekranda bekler; düzeltip \"Gönder\"e basınca karaktere gider" : "Kapalı · cümleniz bitince karaktere hemen gider"}
          on={confirmSend}
          onChange={writeConfirmSend}
        />
      </div>

      {pending.length === 2 && !denied && (
        <button className="btn-outline" data-testid="perm-all" disabled={busy} onClick={() => ask(pending)}>
          Kamera ve mikrofon izni ver
        </button>
      )}

      {denied && (
        <p className={`glass rounded-2xl p-3 text-sm leading-relaxed ${mic === "reddedildi" ? "text-red-500" : "text-muted"}`} data-testid="perm-denied">
          {mic === "reddedildi" ? (
            <>
              {cam === "reddedildi" ? "Kamera ve mikrofon" : "Mikrofon"} izni verilmedi. Adres çubuğundaki kilit simgesinden izni
              açıp sayfayı yenileyin. Bu sırada yazılı modla devam edebilirsiniz.
            </>
          ) : (
            <>Kamera izni verilmedi. Kamerasız devam edebilirsiniz; göz teması ölçülmez.</>
          )}
        </p>
      )}

      {/* Başlat düğmeleri: kart görünür oldukça ekranın altına yapışık durur (kaydırmadan başlanabilsin). */}
      {/* Telefonda ekranın altına sabit (uzun vaka metnini kaydırmadan başlanabilsin); geniş ekranda kartın içinde yapışık. */}
      <div className="sticky-start fixed inset-x-3 bottom-3 z-30 flex flex-col gap-2 rounded-2xl border border-glass-border bg-bg/90 p-2 backdrop-blur-md md:sticky md:inset-x-auto md:z-10 md:-mx-2 md:border-0 md:bg-bg/85">
      <button
        className="btn-primary"
        data-testid="start-voice"
        disabled={!ready || opening}
        aria-busy={opening && going === "ses"}
        onClick={() => go("ses", `/session/${scenarioId}?giris=ses${cam === "verildi" ? "&kamera=1" : ""}`)}
      >
        {opening && going === "ses" ? <Opening /> : "Başla"}
      </button>
      {!ready && <p className="text-center text-xs text-muted">Başlamak için mikrofon izni gerekli</p>}
      <button
        className={defaultInputMode === "text" ? "btn-primary" : "btn-outline"}
        data-testid="start-text"
        disabled={opening}
        aria-busy={opening && going === "yazi"}
        onClick={() => go("yazi", `/session/${scenarioId}?giris=yazi`)}
      >
        {opening && going === "yazi" ? <Opening /> : "Yazılı modla başla"}
      </button>
      </div>
    </div>
  );
}

/** Prova sırasında geçerli bir tercih (açık/kapalı). Tercih tarayıcıda hatırlanır. */
function SwitchRow({ testId, label, detail, on, onChange }: { testId: string; label: string; detail: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-testid={testId}
      data-no-progress
      onClick={() => onChange(!on)}
      className="glass flex items-center gap-3 rounded-2xl px-4 py-2.5 text-left transition-colors hover:bg-glass-strong"
    >
      <span className="flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted">{detail}</span>
      </span>
      <span className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-300 ${on ? "bg-fg" : "bg-fg/20"}`} aria-hidden>
        <span className={`inline-block h-4 w-4 rounded-full bg-bg transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${on ? "translate-x-[18px]" : "translate-x-0.5"}`} />
      </span>
    </button>
  );
}

function PermRow({ testId, label, state, disabled, onClick, icon, toggleable = false }: {
  testId: string; label: string; state: PermState; disabled: boolean; onClick: () => void; icon: React.ReactNode; toggleable?: boolean;
}) {
  const granted = state === "verildi";
  return (
    <button
      type="button"
      data-testid={testId}
      data-state={state}
      onClick={onClick}
      disabled={disabled || (granted && !toggleable)}
      aria-pressed={toggleable ? granted : undefined}
      className="glass flex items-center gap-3 rounded-2xl px-4 py-2.5 text-left transition-colors hover:bg-glass-strong disabled:cursor-default"
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-500 ${granted ? "bg-fg text-bg" : "glass text-fg"}`}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{icon}</svg>
      </span>
      <span className="flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className={`block text-xs ${state === "reddedildi" ? "text-red-500" : "text-muted"}`}>
          {granted ? (toggleable ? "Açık · kapatmak için tıklayın" : "İzin verildi") : state === "reddedildi" ? "Reddedildi — tekrar dene" : toggleable ? "Kapalı · açmak için tıklayın" : "İzin ver"}
        </span>
      </span>
      <span className={`flex h-5 w-5 items-center justify-center rounded-full border transition-all duration-500 ${granted ? "border-fg bg-fg text-bg" : state === "reddedildi" ? "border-red-500" : "border-glass-border"}`}>
        {granted && (
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6L9 17l-5-5" /></svg>
        )}
      </span>
    </button>
  );
}
