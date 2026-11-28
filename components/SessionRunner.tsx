"use client";
// Canlı konuşma döngüsü (proje.md 4.2) + konuşma sonu akışı (4.3).
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CharacterTurn, CharacterTurnLog, DialogueLine, Emotion, Evaluation, Scenario, SttLogEntry, WhisperWord } from "@/lib/types";
import { SessionTimeline } from "@/lib/timeline";
import { CharacterPlayer } from "@/lib/audio/player";
import { streamingAudioUrl } from "@/lib/audio/stream-url";
import { SessionRecorder, getMicStream } from "@/lib/audio/recorder";
import { keepSessionAudio } from "@/lib/audio/session-audio";
import { startPitchSampler } from "@/lib/audio/pitch";
import { GazeWindow, disposePreloadedFaceLandmarker, preloadFaceLandmarker, startGazeSampler, type GazeSampler } from "@/lib/vision/gaze";
import { createLiveSTT, type LiveSTTClientConfig, type LiveSTTProvider } from "@/lib/stt/live";
import { MockLiveSTT } from "@/lib/stt/live/mock";
import { dropReason, isCharacterEcho, isPromptEcho } from "@/lib/stt/live/guard";
import { tokenizeTr } from "@/lib/metrics/normalize";
import { computeMetrics } from "@/lib/metrics";
import { approxWordsFromDialogue } from "@/lib/metrics/approx";
import { mmssFromSec } from "@/lib/labels";
import { CharacterPanel } from "./CharacterPanel";
import { EmotionLine } from "./EmotionLine";
import { LiveTranscript } from "./LiveTranscript";
import { Countdown } from "./Countdown";
import { FirstSpeaker } from "./FirstSpeaker";
import { firstSpeaker } from "@/lib/labels";
import { FinishOverlay, type FinishStep } from "./FinishOverlay";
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
  /** Canlı STT'nin her nihai metni (atılanlar dahil) — oturum dosyasına tanı için yazılır. */
  sttLog: SttLogEntry[];
  /** Son karakter sesinin bittiği an (ms). Hemen ardından gelen metin de yankı olabilir. */
  lastCharEndAt: number;
  /** Bu konuşma parçası karakter konuşurken mi başladı? */
  segmentDuringPlayback: boolean;
  /** Karakter konuşurken ses algılandı; gerçek konuşma olduğu (yankı olmadığı) doğrulanınca araya girme sayılır. */
  pendingBarge: { t: number; turn: number } | null;
  /** Kullanıcının son susma anı (ms) — gecikme ölçümü. */
  userDoneAt: number | null;
  /** Her tur: kullanıcı sustu → karakter sesi duyuldu (ms). */
  turnLatencyMs: number[];
}

/** Karakter sustuktan sonra bu süre içinde gelen metin hâlâ yankı şüphelisi. */
const ECHO_TAIL_MS = 1500;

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
  // "Bitir"e basıldıktan sonra karnenin hangi adımda olduğu (null: konuşma sürüyor)
  const [finishing, setFinishing] = useState<{ steps: FinishStep[]; current: FinishStep } | null>(null);
  const [mockStt, setMockStt] = useState<MockLiveSTT | null>(null);
  const [camStream, setCamStream] = useState<MediaStream | null>(null);
  const [camState, setCamState] = useState<CameraState>("yukleniyor");
  const [gazeRatio, setGazeRatio] = useState<number | null>(null);
  const engine = useRef<Engine | null>(null);
  const autoEnded = useRef(false);
  const timeWarned = useRef(false);

  const getEngine = useCallback((): Engine => {
    if (!engine.current) {
      const timeline = new SessionTimeline();
      engine.current = {
        timeline,
        player: new CharacterPlayer({
          onStart: (turn, emo) => timeline.mark({ type: "char_audio_start", turn, emotion: emo }),
          onEnd: (turn, emo) => {
            timeline.mark({ type: "char_audio_end", turn, emotion: emo });
            if (engine.current) engine.current.lastCharEndAt = timeline.now();
          },
          onVoiceStart: (turn) => {
            const e = engine.current;
            if (!e || e.userDoneAt === null) return;
            // Kullanıcının susması → karakterin sesinin duyulması (VAD bekleme süresi hariç).
            const ms = Math.round(timeline.now() - e.userDoneAt);
            e.userDoneAt = null;
            e.turnLatencyMs.push(ms);
            console.info(`[prova-gecikme] tur ${turn}: kullanıcı sustu → karakter sesi ${ms} ms`);
          },
        }, `/clips/${scenario.character?.voice.voiceId ?? "leyla"}`),
        stt: null, recorder: null, stream: null, stopPitch: null, camStream: null, gaze: null, audioCtx: null,
        dialogue: [], turns: [], mood: startMood, emotion: scenario.character?.startEmotion ?? "sakin",
        queue: Promise.resolve(), finished: false,
        sttLog: [], lastCharEndAt: -Infinity, segmentDuringPlayback: false, pendingBarge: null,
        userDoneAt: null, turnLatencyMs: [],
      };
    }
    return engine.current;
  }, [scenario, startMood]);

  // Kameralı sesli oturumda göz takibi modelini ekran açılır açılmaz yüklemeye başla (~2 sn):
  // kullanıcı "Konuşmayı başlat" + 3-2-1 sayarken hazır olur, konuşma başında "yükleniyor"da beklenmez.
  useEffect(() => {
    if (!camera || initialInput !== "voice") return;
    void preloadFaceLandmarker();
    return () => disposePreloadedFaceLandmarker();
  }, [camera, initialInput]);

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
    if (e.finished) return; // "Bitir"den sonra gelen cevap ne konuşulur ne transkripte eklenir
    const turnNo = e.turns.length + 1;
    const t = e.timeline.now();
    e.turns.push({ turn: turnNo, mood: turn.mood, emotion: turn.emotion, t });
    e.mood = turn.mood;
    e.emotion = turn.emotion;
    setEmotion(turn.emotion);
    setIntensity(turn.intensity);
    setCurve((c) => [...c, { t: t / 1000, mood: turn.mood }]);
    pushLine({ speaker: "character", text: turn.text, t, emotion: turn.emotion, mood: turn.mood });

    // TTS isteği hemen başlar; duygu klibi bu sırada çalar (gecikmeyi gizler). Ses inerken çalmaya başlanır.
    let url: string | null = null;
    const ttsUrl = (async (): Promise<string | null> => {
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: turn.text, emotion: turn.emotion, intensity: turn.intensity, scenarioId: scenario.id }),
        });
        if (!res.ok) {
          setNotice("Karakterin sesi üretilemedi; metin ekranda gösteriliyor.");
          return null;
        }
        url = streamingAudioUrl(res) ?? URL.createObjectURL(await res.blob());
        if (e.finished) {
          // Ses yüklenirken "Bitir"e basıldı → karakter konuşmaya başlamaz.
          URL.revokeObjectURL(url);
          url = null;
          return null;
        }
        return url;
      } catch {
        setNotice("Karakterin sesi üretilemedi; metin ekranda gösteriliyor.");
        return null;
      }
    })();
    setStatus("konusuyor");
    await e.player.playTurn(turnNo, turn.emotion, turn.clip, ttsUrl);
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
    // Süre ve konuşma hemen durur: sayaç donar, karakter susar, mikrofon dinlemeyi bırakır.
    setElapsed(Math.round(e.timeline.now() / 1000));
    const steps: FinishStep[] = e.recorder ? ["durdu", "yazi", "degerlendirme", "kayit"] : ["durdu", "degerlendirme", "kayit"];
    const step = (current: FinishStep) => setFinishing({ steps, current });
    step("durdu");
    setStatus("bitiyor");
    setPartial("");
    e.player.bargeIn();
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
      step("yazi");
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
    step("degerlendirme");
    try {
      const evRes = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scenarioId: scenario.id, dialogue: e.dialogue, metrics }),
      });
      if (!evRes.ok) throw new Error((await evRes.json().catch(() => ({}))).error ?? "Karne üretilemedi");
      const evaluation = (await evRes.json()) as Evaluation;
      step("kayit");
      const saveRes = await fetch("/api/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scenarioId: scenario.id, inputMode: mode, dialogue: e.dialogue, words, timeline: e.timeline.events, metrics, evaluation, sttLog: e.sttLog.slice(-500), turnLatencyMs: e.turnLatencyMs }),
      });
      const saved = (await saveRes.json()) as { id: string };
      if (recording) keepSessionAudio(saved.id, recording);
      router.push(`/report/${saved.id}`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Karne üretilemedi");
      setFinishing(null);
      e.finished = false;
      setStatus("dinliyor");
    }
  }, [getEngine, router, scenario.id, scenario.mode, stopCamera]);

  /** Kullanıcı cümlesi geldi (STT final ya da yazılı mod). Turlar sırayla işlenir. */
  const handleUserText = useCallback((text: string) => {
    const e = getEngine();
    if (e.finished || !text.trim()) return;
    const userLine: DialogueLine = { speaker: "user", text: text.trim(), t: e.timeline.now() };
    if (!e.stt) e.userDoneAt = userLine.t; // yazılı mod: gönderme anı (sesli modda speech_end anı kullanılır)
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
        if (turn.end) {
          setNotice(`${characterName} konuşmayı bitirdi. Karne hazırlanıyor…`);
          await finish();
        }
      } catch {
        setNotice("Karakter cevap veremedi, tekrar deneyin.");
        setStatus("dinliyor");
      }
    });
  }, [characterName, finish, getEngine, pushLine, scenario.id, speakCharacter]);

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
        const lastCharText = () => [...e.dialogue].reverse().find((l) => l.speaker === "character")?.text ?? null;
        const inEchoWindow = () => e.player.isPlaying || e.timeline.now() - e.lastCharEndAt < ECHO_TAIL_MS;
        stt.on("speech_start", (t) => {
          if (e.player.isPlaying && e.player.playingTurn !== null) {
            // Karakter konuşurken ses: kullanıcı mı, hoparlör yankısı mı? Metin gelince karar verilir.
            e.segmentDuringPlayback = true;
            e.pendingBarge = { t, turn: e.player.playingTurn };
            return;
          }
          e.segmentDuringPlayback = inEchoWindow();
          e.timeline.push({ t, type: "user_speech_start" });
          setStatus("dinliyor");
        });
        stt.on("speech_end", (t) => {
          if (e.pendingBarge) {
            // Doğrulanmadı → yankı/gürültü; araya girme sayılmaz, karakter konuşmaya devam eder.
            e.pendingBarge = null;
            return;
          }
          e.timeline.push({ t, type: "user_speech_end" });
          e.userDoneAt = t;
          setStatus("dusunuyor");
          const clip = WAIT_CLIP[e.emotion];
          if (clip && !e.player.isPlaying) void e.player.playFiller(clip);
        });
        stt.on("partial", (text) => {
          const echoWin = e.segmentDuringPlayback || inEchoWindow();
          if (isPromptEcho(text) || isCharacterEcho(text, lastCharText(), echoWin)) {
            setPartial("");
            return;
          }
          if (e.pendingBarge && tokenizeTr(text).length >= 2) {
            // Karakterin cümlesinde olmayan kelimeler → gerçekten kullanıcı konuşuyor: araya girme.
            const { t, turn } = e.pendingBarge;
            e.pendingBarge = null;
            e.timeline.push({ t, type: "user_speech_start" });
            e.timeline.push({ t, type: "barge_in", turn });
            setMarkers((m) => [...m, { t: t / 1000, label: "araya girme" }]);
            e.player.bargeIn();
            setStatus("dinliyor");
          }
          if (!e.pendingBarge) setPartial(text);
        });
        stt.on("final", (text) => {
          const duringPlayback = e.segmentDuringPlayback || inEchoWindow();
          const reason = dropReason(text, lastCharText(), duringPlayback);
          e.sttLog.push({ t: e.timeline.now(), text, dropped: reason, duringPlayback });
          if (!reason && e.pendingBarge) {
            // Ara metin gelmeden nihai metin geldi ve yankı değil → gerçek araya girme.
            const { t, turn } = e.pendingBarge;
            e.pendingBarge = null;
            e.timeline.push({ t, type: "user_speech_start" });
            e.timeline.push({ t, type: "barge_in", turn });
            setMarkers((m) => [...m, { t: t / 1000, label: "araya girme" }]);
            e.player.bargeIn();
          }
          if (reason) {
            // Gürültü / yankı / model uydurması: kullanıcı cümlesi sayma, dinlemeye dön.
            e.pendingBarge = null;
            setPartial("");
            if (!e.finished && !e.player.isPlaying) setStatus("dinliyor");
            return;
          }
          handleUserText(text);
        });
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

  // Süre: hedef durationMin; +1 dk tolerans dolunca konuşma kendiliğinden biter (proje.md 4.3).
  const targetSec = scenario.durationMin * 60;
  const limitSec = (scenario.durationMin + 1) * 60;
  const overTarget = elapsed >= targetSec;
  // Süre sayacı + süre uyarısı + süre dolunca otomatik bitiş
  useEffect(() => {
    if (!started) return;
    const id = setInterval(() => {
      const e = getEngine();
      if (e.finished) return; // "Bitir"e basıldı: süre donar (karne hazırlanırken süre işlemez)
      const sec = Math.round(e.timeline.now() / 1000);
      setElapsed(sec);
      if (sec >= targetSec && !timeWarned.current) {
        timeWarned.current = true;
        setNotice("Süre doldu. Konuşmayı toparlayın; 1 dakika içinde kendiliğinden bitecek.");
      }
      if (sec >= limitSec && !autoEnded.current) {
        autoEnded.current = true; // karne hatası olursa tekrar tekrar denemesin; kullanıcı "Bitir"e basabilir
        setNotice("Süre bitti. Karne hazırlanıyor…");
        void finish();
      }
    }, 500);
    return () => clearInterval(id);
  }, [started, getEngine, finish, targetSec, limitSec]);

  const userFirst = scenario.mode !== "sahne" || !scenario.question;
  const howTo = inputMode === "voice"
    ? [
        "“Konuşmayı başlat”a basınca mikrofon açılır (tarayıcı izin isteyebilir).",
        userFirst
          ? `İlk sözü siz söylersiniz: kendinizi tanıtarak başlayın. ${characterName} sizi dinliyor.`
          : `${characterName} ilk soruyu sorar, sonra siz cevaplarsınız.`,
        `Sustuğunuzda yaklaşık 1 saniye sonra ${characterName} cevap verir. Alttaki ışık kimin sırası olduğunu gösterir.`,
        `Konuşma ${scenario.durationMin} dakika sürer. “Bitir”e bastığınızda, ${characterName} konuşmayı kapattığında ya da süre dolunca karne hazırlanır.`,
      ]
    : [
        userFirst ? "İlk mesajı siz yazarsınız." : `${characterName} ilk soruyu sorar.`,
        `Konuşma ${scenario.durationMin} dakika sürer. “Bitir”e bastığınızda ya da süre dolunca karne hazırlanır.`,
      ];

  return (
    <div className="flex h-screen flex-col">
      {countdown !== null && <Countdown value={countdown} characterName={characterName} firstLine={firstSpeaker(scenario).title} />}
      {finishing && <FinishOverlay steps={finishing.steps} current={finishing.current} durationSec={elapsed} />}
      <TopBar>
        <span className="hidden text-muted sm:inline">{scenario.title}</span>
        <span
          className={`rounded-full px-3 py-1 font-semibold tabular-nums ${overTarget ? "bg-red-500/15 text-red-500" : "border border-line bg-surface-2 text-fg"}`}
          data-testid="timer"
          title={`Hedef süre ${scenario.durationMin} dk; ${scenario.durationMin + 1}. dakikanın sonunda konuşma kendiliğinden biter.`}
        >
          ⏱ {mmssFromSec(elapsed)} / {mmssFromSec(targetSec)}
        </span>
        {inputMode === "voice" && started && (
          <button className="btn-outline" onClick={() => void switchToText()} data-testid="switch-text">Yazılı moda geç</button>
        )}
        <button className="btn-primary" onClick={() => void finish()} disabled={!started || status === "bitiyor"} data-testid="finish">
          Bitir · karneyi al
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
          <CharacterPanel name={characterName} avatar={scenario.character?.avatar ?? scenario.interviewer?.avatar} emotion={emotion} intensity={intensity} speaking={status === "konusuyor"} hasAvatar />
          {scenario.mode !== "sahne" && (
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
            <div className="flex flex-col items-center gap-3">
              <FirstSpeaker scenario={scenario} className="w-full" />
              <ol className="card w-full list-inside list-decimal space-y-1 px-5 py-3 text-sm text-muted" data-testid="how-to">
                {howTo.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
              <button className="btn-coral px-8 py-3 text-base" onClick={beginWithCountdown} disabled={countdown !== null} data-testid="begin">
                {inputMode === "voice" ? "Konuşmayı başlat" : "Yazılı konuşmayı başlat"}
              </button>
            </div>
          ) : inputMode === "text" ? (
            <TextModeChat disabled={status === "dusunuyor" || status === "bitiyor"} onSend={handleUserText} />
          ) : (
            <div className="flex flex-col items-center">
              <ListeningIndicator
                status={status}
                characterName={characterName}
                firstTurn={userFirst && dialogue.length === 0}
              />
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
