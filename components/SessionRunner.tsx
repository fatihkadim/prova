"use client";
// Canlı konuşma döngüsü (proje.md 4.2) + konuşma sonu akışı (4.3).
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CharacterTurn, CharacterTurnLog, DialogueLine, Emotion, Evaluation, Scenario, WhisperWord } from "@/lib/types";
import { SessionTimeline } from "@/lib/timeline";
import { CharacterPlayer } from "@/lib/audio/player";
import { SessionRecorder, getMicStream } from "@/lib/audio/recorder";
import { keepSessionAudio } from "@/lib/audio/session-audio";
import { startPitchSampler } from "@/lib/audio/pitch";
import { GazeWindow, startGazeSampler, type GazeSampler } from "@/lib/vision/gaze";
import { createLiveSTT, type LiveSTTClientConfig, type LiveSTTProvider } from "@/lib/stt/live";
import { MockLiveSTT } from "@/lib/stt/live/mock";
import { computeMetrics } from "@/lib/metrics";
import { approxWordsFromDialogue } from "@/lib/metrics/approx";
import { mmssFromSec } from "@/lib/labels";
import { CharacterPanel } from "./CharacterPanel";
import { EmotionLine } from "./EmotionLine";
import { LiveTranscript } from "./LiveTranscript";
import { Countdown } from "./Countdown";
import { ListeningIndicator, type LoopStatus } from "./ListeningIndicator";
import { TextModeChat } from "./TextModeChat";
import { TopBar } from "./TopBar";
import { CameraPreview, type CameraState } from "./CameraPreview";

const WAIT_CLIP: Partial<Record<Emotion, "hmm" | "sigh_soft" | "sigh_heavy">> = {
  endiseli: "hmm", uzgun: "sigh_heavy", agliyor: "sigh_heavy", sakin: "hmm", rahatlamis: "sigh_soft",
};

interface Engine {
  timeline: SessionTimeline;
  player: CharacterPlayer;
  stt: LiveSTTProvider | null;
  recorder: SessionRecorder | null;
  stream: MediaStream | null;
  stopPitch: (() => void) | null;
  camStream: MediaStream | null;
  gaze: GazeSampler | null;
  audioCtx: AudioContext | null;
  dialogue: DialogueLine[];
  turns: CharacterTurnLog[];
  mood: number;
  emotion: Emotion;
  queue: Promise<void>;
  finished: boolean;
}

export interface SessionRunnerProps {
  scenario: Scenario;
  initialInput: "voice" | "text";
  /** Kamera izni (?kamera=1): önizleme açılır, göz teması örneklenir. */
  camera?: boolean;
  live: LiveSTTClientConfig;
  startMood: number;
  characterName: string;
}

export function SessionRunner({ scenario, initialInput, camera = false, live, startMood, characterName }: SessionRunnerProps) {
  const router = useRouter();
  const [inputMode, setInputMode] = useState<"voice" | "text">(initialInput);
  const [started, setStarted] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const countdownTimers = useRef<number[]>([]);
  const [status, setStatus] = useState<LoopStatus>("hazir");
  const [dialogue, setDialogue] = useState<DialogueLine[]>([]);
  const [partial, setPartial] = useState("");
  const [emotion, setEmotion] = useState<Emotion>(scenario.character?.startEmotion ?? "sakin");
  const [intensity, setIntensity] = useState(0.4);
  const [curve, setCurve] = useState<{ t: number; mood: number }[]>([{ t: 0, mood: startMood }]);
  const [markers, setMarkers] = useState<{ t: number; label: string }[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [mockStt, setMockStt] = useState<MockLiveSTT | null>(null);
  const [camStream, setCamStream] = useState<MediaStream | null>(null);
  const [camState, setCamState] = useState<CameraState>("yukleniyor");
  const [gazeRatio, setGazeRatio] = useState<number | null>(null);
  const engine = useRef<Engine | null>(null);

  const getEngine = useCallback((): Engine => {
    if (!engine.current) {
      const timeline = new SessionTimeline();
      engine.current = {
        timeline,
        player: new CharacterPlayer({
          onStart: (turn, emo) => timeline.mark({ type: "char_audio_start", turn, emotion: emo }),
          onEnd: (turn, emo) => timeline.mark({ type: "char_audio_end", turn, emotion: emo }),
        }),
        stt: null, recorder: null, stream: null, stopPitch: null, camStream: null, gaze: null, audioCtx: null,
        dialogue: [], turns: [], mood: startMood, emotion: scenario.character?.startEmotion ?? "sakin",
        queue: Promise.resolve(), finished: false,
      };
    }
    return engine.current;
  }, [scenario, startMood]);

  // Süre sayacı
  useEffect(() => {
    if (!started) return;
    const id = setInterval(() => setElapsed(Math.round(getEngine().timeline.now() / 1000)), 500);
    return () => clearInterval(id);
  }, [started, getEngine]);

  // Sayfadan çıkarken kaynakları bırak
  useEffect(() => () => {
    const e = engine.current;
    if (!e) return;
    void e.stt?.stop();
    e.stopPitch?.();
    e.gaze?.stop();
    e.stream?.getTracks().forEach((t) => t.stop());
    e.camStream?.getTracks().forEach((t) => t.stop());
    void e.audioCtx?.close();
  }, []);

  const pushLine = useCallback((line: DialogueLine) => {
    const e = getEngine();
    e.dialogue = [...e.dialogue, line];
    setDialogue(e.dialogue);
  }, [getEngine]);

  /** Karakter turu: /api/character → duygu çizgisi → klip + /api/tts. */
  const speakCharacter = useCallback(async (turn: CharacterTurn) => {
    const e = getEngine();
    const turnNo = e.turns.length + 1;
    const t = e.timeline.now();
    e.turns.push({ turn: turnNo, mood: turn.mood, emotion: turn.emotion, t });
    e.mood = turn.mood;
    e.emotion = turn.emotion;
    setEmotion(turn.emotion);
    setIntensity(turn.intensity);
    setCurve((c) => [...c, { t: t / 1000, mood: turn.mood }]);
    pushLine({ speaker: "character", text: turn.text, t, emotion: turn.emotion });

    let url: string | null = null;
    let clip = turn.clip;
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: turn.text, emotion: turn.emotion, intensity: turn.intensity, scenarioId: scenario.id }),
      });
      if (res.ok) {
        url = URL.createObjectURL(await res.blob());
        if (res.headers.get("x-prova-tts-provider") === "elevenlabs") clip = null; // etiket zaten duyguyu veriyor
      } else {
        setNotice("Karakterin sesi üretilemedi; metin ekranda gösteriliyor.");
      }
    } catch {
      setNotice("Karakterin sesi üretilemedi; metin ekranda gösteriliyor.");
    }
    setStatus("konusuyor");
    await e.player.playTurn(turnNo, turn.emotion, clip, url);
    if (url) URL.revokeObjectURL(url);
    if (!e.finished) setStatus("dinliyor");
  }, [getEngine, pushLine, scenario.id]);

  const stopCamera = useCallback((e: Engine) => {
    e.gaze?.stop();
    e.gaze = null;
    e.camStream?.getTracks().forEach((t) => t.stop());
    e.camStream = null;
    setCamStream(null);
  }, []);

  const finish = useCallback(async () => {
    const e = getEngine();
    if (e.finished) return;
    e.finished = true;
    setStatus("bitiyor");
    setPartial("");
    await e.stt?.stop().catch(() => undefined);
    e.stopPitch?.();
    stopCamera(e);
    let words: WhisperWord[] = [];
    let approximate = false;
    const mode = e.recorder ? "voice" : "text";
    let recording: Blob | null = null;
    if (e.recorder) {
      const blob = await e.recorder.stop();
      recording = blob;
      e.stream?.getTracks().forEach((t) => t.stop());
      try {
        const form = new FormData();
        form.append("file", blob, "kayit.webm");
        const res = await fetch("/api/transcribe", { method: "POST", body: form });
        if (!res.ok) throw new Error(String(res.status));
        words = ((await res.json()) as { words: WhisperWord[] }).words;
      } catch {
        approximate = true;
        words = approxWordsFromDialogue(e.dialogue, e.timeline.events);
      }
    }
    const metrics = computeMetrics({
      mode: scenario.mode, inputMode: mode, words, timeline: e.timeline.events,
      dialogue: e.dialogue, characterTurns: e.turns, approximate,
    });
    try {
      const evRes = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scenarioId: scenario.id, dialogue: e.dialogue, metrics }),
      });
      if (!evRes.ok) throw new Error((await evRes.json().catch(() => ({}))).error ?? "Karne üretilemedi");
      const evaluation = (await evRes.json()) as Evaluation;
      const saveRes = await fetch("/api/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scenarioId: scenario.id, inputMode: mode, dialogue: e.dialogue, words, timeline: e.timeline.events, metrics, evaluation }),
      });
      const saved = (await saveRes.json()) as { id: string };
      if (recording) keepSessionAudio(saved.id, recording);
      router.push(`/report/${saved.id}`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Karne üretilemedi");
      e.finished = false;
      setStatus("dinliyor");
    }
  }, [getEngine, router, scenario.id, scenario.mode, stopCamera]);

  /** Kullanıcı cümlesi geldi (STT final ya da yazılı mod). Turlar sırayla işlenir. */
  const handleUserText = useCallback((text: string) => {
    const e = getEngine();
    if (e.finished || !text.trim()) return;
    const userLine: DialogueLine = { speaker: "user", text: text.trim(), t: e.timeline.now() };
    const history = e.dialogue;
    pushLine(userLine);
    setPartial("");
    e.queue = e.queue.then(async () => {
      setStatus("dusunuyor");
      try {
        const res = await fetch("/api/character", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ scenarioId: scenario.id, history, userText: userLine.text, prevMood: e.mood }),
        });
        const turn = (await res.json()) as CharacterTurn;
        await speakCharacter(turn);
        if (turn.end) await finish();
      } catch {
        setNotice("Karakter cevap veremedi, tekrar deneyin.");
        setStatus("dinliyor");
      }
    });
  }, [finish, getEngine, pushLine, scenario.id, speakCharacter]);

  const switchToText = useCallback(async (reason?: string) => {
    const e = getEngine();
    await e.stt?.stop().catch(() => undefined);
    e.stt = null;
    stopCamera(e); // göz teması yalnızca konuşurken ölçülür; yazılı modda kamera kapanır
    setMockStt(null);
    setInputMode("text");
    setPartial("");
    if (reason) setNotice(reason);
  }, [getEngine, stopCamera]);

  /** Kamera + göz teması örnekleyici. Hata oturumu durdurmaz; yalnızca göz teması ölçülmez. */
  async function startCamera(e: Engine) {
    setCamState("yukleniyor");
    try {
      e.camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } });
      setCamStream(e.camStream);
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = e.camStream;
      await video.play();
      const win = new GazeWindow(10);
      const sampler = await startGazeSampler(video, (atCamera) => {
        e.timeline.push({ t: e.timeline.now(), type: "gaze", atCamera });
        win.push(atCamera);
        setGazeRatio(win.ratio);
      });
      if (e.finished) { sampler.stop(); return; }
      e.gaze = sampler;
      setCamState("aktif");
    } catch {
      setCamState("hata");
      setNotice("Kamera ya da yüz takibi başlatılamadı; göz teması bu oturumda ölçülmeyecek.");
    }
  }

  // "Konuşmayı başlat" → 3, 2, 1 → konuşma başlar. Sayfadan çıkılırsa zamanlayıcılar iptal.
  useEffect(() => () => countdownTimers.current.forEach((t) => window.clearTimeout(t)), []);
  function beginWithCountdown() {
    if (countdown !== null || started) return;
    setCountdown(3);
    countdownTimers.current = [
      window.setTimeout(() => setCountdown(2), 1000),
      window.setTimeout(() => setCountdown(1), 2000),
      window.setTimeout(() => {
        setCountdown(null);
        void start();
      }, 3000),
    ];
  }

  async function start() {
    const e = getEngine();
    setStarted(true);
    if (inputMode === "voice") {
      try {
        e.stream = await getMicStream();
        e.recorder = new SessionRecorder(e.stream);
        e.recorder.start();
        e.timeline.reset();
        const stt = createLiveSTT(live, () => e.timeline.now());
        stt.on("speech_start", (t) => {
          e.timeline.push({ t, type: "user_speech_start" });
          if (e.player.isPlaying && e.player.playingTurn !== null) {
            e.timeline.push({ t, type: "barge_in", turn: e.player.playingTurn });
            setMarkers((m) => [...m, { t: t / 1000, label: "araya girme" }]);
            e.player.bargeIn();
          }
          setStatus("dinliyor");
        });
        stt.on("speech_end", (t) => {
          e.timeline.push({ t, type: "user_speech_end" });
          setStatus("dusunuyor");
          const clip = WAIT_CLIP[e.emotion];
          if (clip && !e.player.isPlaying) void e.player.playFiller(clip);
        });
        stt.on("partial", (text) => setPartial(text));
        stt.on("final", (text) => handleUserText(text));
        stt.on("error", () => void switchToText("Canlı ses bağlantısı koptu; yazılı moda geçildi. Karakter ve karne aynı şekilde çalışır."));
        await stt.start(e.stream);
        e.stt = stt;
        if (stt instanceof MockLiveSTT) setMockStt(stt);
        if (scenario.mode === "sahne") {
          e.audioCtx = new AudioContext();
          const src = e.audioCtx.createMediaStreamSource(e.stream);
          e.stopPitch = startPitchSampler(e.audioCtx, src, (hz) => e.timeline.push({ t: e.timeline.now(), type: "pitch", hz }));
        }
        if (camera) void startCamera(e);
        setStatus("dinliyor");
      } catch {
        await switchToText("Mikrofon ya da canlı ses tanıma başlatılamadı; yazılı moda geçildi.");
      }
    } else {
      e.timeline.reset();
      setStatus("dinliyor");
    }
    if (scenario.mode === "sahne" && scenario.question) {
      await speakCharacter({ emotion: "sakin", intensity: 0.2, mood: startMood, clip: null, text: scenario.question, end: false });
    }
  }

  const limitSec = (scenario.durationMin + 1) * 60;

  return (
    <div className="flex h-screen flex-col">
      {countdown !== null && <Countdown value={countdown} characterName={characterName} />}
      <TopBar>
        <span className="hidden text-muted sm:inline">{scenario.title}</span>
        <span className={`rounded-full px-3 py-1 font-semibold ${elapsed > limitSec ? "bg-red-500/15 text-red-500" : "border border-line bg-surface-2 text-fg"}`} data-testid="timer">
          ⏱ {mmssFromSec(elapsed)}
        </span>
        {inputMode === "voice" && started && (
          <button className="btn-outline" onClick={() => void switchToText()} data-testid="switch-text">Yazılı moda geç</button>
        )}
        <button className="btn-primary" onClick={() => void finish()} disabled={!started || status === "bitiyor"} data-testid="finish">
          Bitir
        </button>
      </TopBar>

      {notice && (
        <div className="mx-6 mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900 md:mx-12" data-testid="notice" role="status">
          {notice}
        </div>
      )}

      {/* Sol: kim konuşuyor ve duygusu nasıl değişiyor. Sağ: kamera, transkript, kontroller. Her şey kaydırmadan görünür. */}
      <main className="grid min-h-0 flex-1 gap-6 overflow-y-auto px-6 py-6 md:grid-cols-[minmax(300px,1fr)_2.2fr] md:overflow-hidden md:px-12">
        <div className="flex min-h-0 flex-col gap-4">
          <CharacterPanel name={characterName} emotion={emotion} intensity={intensity} speaking={status === "konusuyor"} hasAvatar={!!scenario.character} />
          {scenario.mode === "zor-konusma" && (
            <p className="rounded-xl border-l-4 border-petrol bg-surface px-4 py-2 text-sm text-muted">
              Konuşurken onun sözünü kesersen bu “araya girme” sayılır.
            </p>
          )}
          <EmotionLine points={curve} markers={markers} height={110} characterName={characterName} />
        </div>
        <div className="flex min-h-0 flex-col gap-4">
          {camera && started && inputMode === "voice" && camStream && (
            <CameraPreview stream={camStream} state={camState} ratio={gazeRatio} />
          )}
          <LiveTranscript lines={dialogue} partial={partial} characterName={characterName} />
          {!started ? (
            <button className="btn-coral self-center px-8 py-3 text-base" onClick={beginWithCountdown} disabled={countdown !== null} data-testid="begin">
              {inputMode === "voice" ? "Konuşmayı başlat" : "Yazılı konuşmayı başlat"}
            </button>
          ) : inputMode === "text" ? (
            <TextModeChat disabled={status === "dusunuyor" || status === "bitiyor"} onSend={handleUserText} />
          ) : (
            <div className="flex flex-col items-center">
              <ListeningIndicator status={status} characterName={characterName} />
              {mockStt && (
                <button className="text-xs text-muted underline" onClick={() => mockStt.simulateTurn()} data-testid="mock-say">
                  (mock) sıradaki cümleyi söylemiş gibi yap
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
