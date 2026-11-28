"use client";
// Telefon botu ekranı: santrale bağlanır, gelen çağrıyı seçili senaryoyla açar, canlı transkripti ve karneyi gösterir.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { DialogueLine, Emotion, Scenario } from "@/lib/types";
import type { LiveSTTClientConfig } from "@/lib/stt/live";
import { PhoneAudio } from "@/lib/phone/audio";
import { PhoneLine, type IncomingCall, type LineState, type PhoneConfig } from "@/lib/phone/sip";
import { PhoneCallEngine, type CallPhase } from "@/lib/phone/call";
import { maskNumber, toSantralNumber } from "@/lib/phone/number";
import { EMOTION_DOT, EMOTION_LABEL, MODE_LABEL, mmssFromSec } from "@/lib/labels";
import { LiveTranscript } from "./LiveTranscript";
import { FinishOverlay, type FinishStep } from "./FinishOverlay";

export interface PhoneScenarioOption { scenario: Scenario; characterName: string; startMood: number }

interface CallRecord { at: string; caller: string; title: string; reportId: string | null; reason?: string; durationSec: number }

const LINE_LABEL: Record<LineState | "kapali", string> = {
  kapali: "Kapalı",
  baglaniyor: "Santrale bağlanıyor…",
  hazir: "Hazır: aranabilir",
  kopuk: "Bağlantı koptu, yeniden deneniyor…",
  hata: "Bağlanamadı",
};

const PHASE_LABEL: Record<CallPhase, string> = {
  aciliyor: "Çağrı açılıyor",
  riza: "Aydınlatma okunuyor, onay bekleniyor",
  konusma: "Görüşme sürüyor",
  karne: "Karne hazırlanıyor",
  bitti: "Görüşme bitti",
};

export function PhoneBot({ options, configured, extension, live }: {
  options: PhoneScenarioOption[]; configured: boolean; extension: string; live: LiveSTTClientConfig;
}) {
  const [selectedId, setSelectedId] = useState(options[0]?.scenario.id ?? "");
  const [line, setLine] = useState<LineState | "kapali">("kapali");
  const [lineDetail, setLineDetail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [monitor, setMonitor] = useState(true);
  const [phase, setPhase] = useState<CallPhase | null>(null);
  const [caller, setCaller] = useState<string | null>(null);
  const [dialogue, setDialogue] = useState<DialogueLine[]>([]);
  const [partial, setPartial] = useState("");
  const [emotion, setEmotion] = useState<{ e: Emotion; mood: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [latency, setLatency] = useState<number[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [callStart, setCallStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [finishing, setFinishing] = useState<{ step: FinishStep; durationSec: number } | null>(null);
  /** Son görüşmenin sonucu: karne hazırsa büyük kartta gösterilir (web provasında karne sayfasına geçilir; bot sekmesi açık kalmalı). */
  const [lastResult, setLastResult] = useState<CallRecord | null>(null);
  const [callMe, setCallMe] = useState("");
  const [callMeState, setCallMeState] = useState<{ busy: boolean; msg: string | null; ok: boolean }>({ busy: false, msg: null, ok: false });

  const audio = useRef<PhoneAudio | null>(null);
  const phone = useRef<PhoneLine | null>(null);
  const selected = useRef<PhoneScenarioOption | undefined>(options[0]);
  const monitorRef = useRef(monitor);
  const wakeLock = useRef<{ release(): Promise<void> } | null>(null);

  useEffect(() => {
    selected.current = options.find((o) => o.scenario.id === selectedId);
  }, [options, selectedId]);

  useEffect(() => {
    monitorRef.current = monitor;
    audio.current?.setMonitor(monitor);
  }, [monitor]);

  // Görüşme süresi sayacı
  useEffect(() => {
    if (callStart === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [callStart]);

  // Sayfadan çıkınca hat kapanır (dahili "pasif" olur).
  useEffect(() => () => {
    phone.current?.stop();
    void audio.current?.close();
    void wakeLock.current?.release().catch(() => undefined);
  }, []);

  const handleIncoming = useCallback((call: IncomingCall) => {
    const opt = selected.current;
    const a = audio.current;
    if (!opt || !a) {
      call.hangup();
      return;
    }
    setCaller(call.caller);
    setDialogue([]);
    setPartial("");
    setNotice(null);
    setLatency([]);
    setEmotion(null);
    setFinishing(null);
    setLastResult(null);
    setCallStart(Date.now());
    setNow(Date.now());
    const engine = new PhoneCallEngine({
      scenario: opt.scenario,
      characterName: opt.characterName,
      startMood: opt.startMood,
      live,
      audio: a,
      call,
      ui: {
        onPhase: setPhase,
        onDialogue: setDialogue,
        onPartial: setPartial,
        onEmotion: (e, mood) => setEmotion({ e, mood }),
        onNotice: setNotice,
        onLatency: (ms) => setLatency((l) => [...l, ms]),
        onFinishStep: (step, durationSec) => setFinishing({ step, durationSec }),
      },
    });
    const at = new Date().toISOString();
    void engine.run().then((r) => {
      const rec: CallRecord = { at, caller: call.caller, title: `${opt.scenario.title} · ${opt.characterName}`, ...r };
      setCallStart(null);
      setPartial("");
      setFinishing(null);
      setCalls((c) => [rec, ...c].slice(0, 20));
      // Rıza verilmeden kapanan çağrılarda büyük kart gösterilmez; yalnızca listede kalır.
      if (r.reportId || r.durationSec > 0) setLastResult(rec);
      // Web provasındaki gibi karne kendiliğinden açılır (yeni sekmede: bu sekme bir sonraki çağrı için açık kalmalı).
      // Tarayıcı açılır pencereyi engellerse kart üzerindeki düğme kullanılır.
      if (r.reportId) window.open(`/report/${r.reportId}`, "_blank", "noopener");
    });
  }, [live]);

  async function startLine() {
    setError(null);
    try {
      const a = audio.current ?? new PhoneAudio();
      audio.current = a;
      await a.resume(); // düğmeye basış: tarayıcı sesi ancak kullanıcı hareketiyle açar
      a.setMonitor(monitorRef.current);
      const res = await fetch("/api/phone/config", { cache: "no-store" });
      const body = (await res.json()) as PhoneConfig & { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Santral ayarları alınamadı");
      const p = new PhoneLine({
        onState: (s, detail) => {
          setLine(s);
          setLineDetail(detail ?? null);
        },
        onIncoming: handleIncoming,
      });
      phone.current = p;
      await p.start(body);
      // Ekran kararınca sekme uyutulmasın (destekleyen tarayıcılarda)
      const nav = navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } };
      wakeLock.current = (await nav.wakeLock?.request("screen").catch(() => null)) ?? null;
    } catch (e) {
      setLine("hata");
      setError(e instanceof Error ? e.message : "Bot başlatılamadı");
    }
  }

  /**
   * "Beni ara": bot numarayı santral üzerinden kendisi arar (sunucuya gitmez, kaydedilmez); açılınca görüşme
   * gelen çağrıdaki gibi aydınlatmayla başlar. Giriş kutusu hemen temizlenir.
   */
  function startCallMe() {
    const full = toSantralNumber(callMe);
    if (!full) {
      setCallMeState({ busy: false, msg: "Geçerli bir Türkiye telefon numarası girin (ör. 0532 123 45 67).", ok: false });
      return;
    }
    try {
      const call = phone.current?.dial(full.slice(2), maskNumber(full));
      if (!call) throw new Error("Bot santrale bağlı değil");
      setCallMe("");
      setCallMeState({ busy: false, msg: "Aranıyor… Telefon çalınca açın; bot aydınlatmayla başlayacak.", ok: true });
      handleIncoming(call);
    } catch (e) {
      setCallMeState({ busy: false, msg: e instanceof Error ? e.message : "Arama başlatılamadı", ok: false });
    }
  }

  function stopLine() {
    phone.current?.stop();
    phone.current = null;
    setLine("kapali");
    setLineDetail(null);
    void wakeLock.current?.release().catch(() => undefined);
    wakeLock.current = null;
  }

  const inCall = phase !== null && phase !== "bitti";
  const opt = options.find((o) => o.scenario.id === selectedId);
  const avgLatency = latency.length ? Math.round(latency.reduce((a, b) => a + b, 0) / latency.length) : null;
  const lineOn = line !== "kapali";

  return (
    <main className="mx-auto box-content grid max-w-page gap-6 px-6 pb-24 pt-10 lg:grid-cols-[minmax(320px,1fr)_1.6fr]">
      {finishing && <FinishOverlay steps={["durdu", "yazi", "degerlendirme", "kayit"]} current={finishing.step} durationSec={finishing.durationSec} />}
      {lastResult && !finishing && (
        <div className="countdown-backdrop fixed inset-0 z-50 flex items-center justify-center p-6" role="dialog" aria-modal="true" data-testid="phone-result">
          <div className="card w-full max-w-md p-8 text-center">
            {lastResult.reportId ? (
              <>
                <h2 className="text-2xl font-semibold">Karne hazır</h2>
                <p className="mt-2 text-sm text-muted">{lastResult.title} · {lastResult.caller} · {mmssFromSec(lastResult.durationSec)}</p>
                <p className="mt-2 text-xs text-muted">Karne yeni sekmede açıldı. Açılmadıysa aşağıdaki düğmeye basın. Bot bir sonraki çağrıya hazır.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  <Link href={`/report/${lastResult.reportId}`} target="_blank" className="btn-coral px-6 py-2.5" data-testid="phone-result-open">Karneyi aç</Link>
                  <button className="btn-outline px-6 py-2.5" onClick={() => setLastResult(null)}>Kapat</button>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-semibold">Karne oluşturulmadı</h2>
                <p className="mt-2 text-sm text-muted">{lastResult.reason ?? "Bilinmeyen bir sorun oldu."}</p>
                <button className="btn-outline mt-6 px-6 py-2.5" onClick={() => setLastResult(null)}>Kapat</button>
              </>
            )}
          </div>
        </div>
      )}
      <section className="flex flex-col gap-4">
        <div>
          <h1 className="text-shine text-3xl font-semibold tracking-tight">Telefon botu</h1>
          <p className="mt-2 text-sm text-muted">
            Bu sekme santrale <b>{extension || "dahili"}</b> numaralı dahili olarak bağlanır. Sekme açık kaldıkça bu dahiliyi
            arayan herkes seçili senaryoyla telefonda prova yapar; görüşme bitince karne aşağıda çıkar.
          </p>
        </div>

        {!configured && (
          <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
            .env içinde <code>SANTRAL_SIP_USERNAME</code> ve <code>SANTRAL_SIP_PASSWORD</code> tanımlı değil. Ekleyip dev sunucusunu yeniden başlatın.
          </p>
        )}

        <div className="card flex flex-col gap-3 p-5" data-testid="phone-line">
          <div className="flex items-center gap-3">
            <span className={`h-3 w-3 rounded-full ${line === "hazir" ? "bg-emerald-500" : line === "hata" ? "bg-red-500" : lineOn ? "animate-pulse bg-amber-400" : "bg-line"}`} />
            <span className="font-semibold" data-testid="phone-line-state">{inCall ? `Görüşmede · ${caller ?? ""}` : LINE_LABEL[line]}</span>
          </div>
          {lineDetail && <p className="text-sm text-muted">{lineDetail}</p>}
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            {!lineOn || line === "hata" ? (
              <button className="btn-coral px-5 py-2" onClick={() => void startLine()} disabled={!configured} data-testid="phone-start">Botu başlat</button>
            ) : (
              <button className="btn-outline px-5 py-2" onClick={stopLine} disabled={inCall} data-testid="phone-stop">Botu durdur</button>
            )}
          </div>
        </div>

        <form
          className="card flex flex-col gap-2 p-5 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            startCallMe();
          }}
          data-testid="phone-call-me"
        >
          <span className="font-semibold">Beni ara</span>
          <span className="text-muted">Bot bu numarayı santral üzerinden normal hattan arar; açınca görüşme başlar. Numara kaydedilmez, sunucuya gönderilmez.</span>
          <div className="flex gap-2">
            <input
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="0532 123 45 67"
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2"
              value={callMe}
              onChange={(e) => setCallMe(e.target.value)}
              data-testid="phone-call-me-number"
            />
            <button className="btn-primary px-4 py-2" type="submit" disabled={line !== "hazir" || inCall || callMeState.busy || !callMe.trim()} data-testid="phone-call-me-start">
              {callMeState.busy ? "Aranıyor…" : "Ara"}
            </button>
          </div>
          {line !== "hazir" && <span className="text-xs text-muted">Önce botu başlatın; durum &quot;Hazır&quot; olunca arama yapılabilir.</span>}
          {callMeState.msg && <span className={callMeState.ok ? "text-emerald-600" : "text-red-600"} role="status">{callMeState.msg}</span>}
        </form>

        <label className="card flex flex-col gap-2 p-5 text-sm">
          <span className="font-semibold">Telefondaki senaryo</span>
          <select
            className="rounded-lg border border-line bg-surface px-3 py-2"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            disabled={inCall}
            data-testid="phone-scenario"
          >
            {options.map((o) => (
              <option key={o.scenario.id} value={o.scenario.id}>
                {MODE_LABEL[o.scenario.mode]} · {o.scenario.title} · {o.characterName}
              </option>
            ))}
          </select>
          {opt && <span className="text-muted">{opt.scenario.durationMin} dakika; süre dolunca görüşme kibarca kapatılır. Bir sonraki çağrı yeni seçimle başlar.</span>}
        </label>

        <label className="card flex items-center justify-between gap-3 p-5 text-sm">
          <span>
            <span className="block font-semibold">Hoparlörden dinlet</span>
            <span className="text-muted">İki taraf da bu bilgisayardan duyulur (sunum için). Kayıt yapılmaz.</span>
          </span>
          <input type="checkbox" className="h-5 w-5" checked={monitor} onChange={(e) => setMonitor(e.target.checked)} data-testid="phone-monitor" />
        </label>

        <div className="card p-5 text-xs leading-relaxed text-muted">
          <p className="font-semibold text-fg">Gizlilik</p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>Arayan önce kısa aydınlatmayı dinler; &quot;evet&quot; demeden (ya da 1&apos;e basmadan) konuşma başlamaz, hiçbir şey kaydedilmez.</li>
            <li>Arayanın numarası sunucuya gönderilmez ve saklanmaz; burada yalnızca son iki hanesi görünür.</li>
            <li>Ses kaydı tutulmaz. Karne, web provasındaki gibi şifreli yerel veritabanına yazılır.</li>
          </ul>
        </div>
      </section>

      <section className="flex min-h-[520px] flex-col gap-4">
        <div className="card flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm" data-testid="phone-call-status">
          <span className="font-semibold">{phase ? PHASE_LABEL[phase] : "Çağrı bekleniyor"}</span>
          {callStart !== null && <span className="tabular-nums text-muted">⏱ {mmssFromSec(Math.max(0, Math.round((now - callStart) / 1000)))}</span>}
          {emotion && (
            <span className="chip">
              <span className={`h-2 w-2 rounded-full ${EMOTION_DOT[emotion.e]}`} />
              {opt?.characterName} · {EMOTION_LABEL[emotion.e]} · mood {emotion.mood}
            </span>
          )}
          {avgLatency !== null && <span className="text-muted" title="Arayan sustu → karakterin sesi telefona çıktı">Ort. cevap süresi {(avgLatency / 1000).toFixed(1)} sn</span>}
        </div>
        {notice && <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900" role="status">{notice}</p>}
        <LiveTranscript lines={dialogue} partial={partial} characterName={opt?.characterName ?? "Karakter"} />

        <div className="card p-5" data-testid="phone-calls">
          <h2 className="font-bold">Bu oturumdaki çağrılar</h2>
          {calls.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Henüz çağrı yok. {extension ? `${extension} numaralı dahiliyi arayın.` : ""}</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {calls.map((c) => (
                <li key={c.at} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
                  <span>
                    <span className="block font-semibold">{c.title}</span>
                    <span className="text-muted">{new Date(c.at).toLocaleTimeString("tr-TR")} · {c.caller}{c.durationSec ? ` · ${mmssFromSec(c.durationSec)}` : ""}</span>
                  </span>
                  {c.reportId ? (
                    <Link href={`/report/${c.reportId}`} target="_blank" className="btn-primary px-4 py-1.5" data-testid="phone-report-link">Karneyi aç</Link>
                  ) : (
                    <span className="text-muted">{c.reason ?? "Karne yok"}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
