"use client";
// Canlı konuşma döngüsü (proje.md 4.2) + konuşma sonu akışı (4.3).
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CharacterTurn, CharacterTurnLog, CoachHint, CoachProgress, DialogueLine, Direction, DirectorPhase, Emotion, Evaluation, Scenario, SttLogEntry, WhisperWord } from "@/lib/types";
import { SessionTimeline } from "@/lib/timeline";
import { CharacterPlayer } from "@/lib/audio/player";
import { streamingAudioUrl } from "@/lib/audio/stream-url";
import { SessionRecorder, getMicStream } from "@/lib/audio/recorder";
import { micProblemMessage, watchMic, type MicProblem, type MicWatch } from "@/lib/audio/mic-watch";
import { useRealUnmount } from "@/lib/use-real-unmount";
import { keepSessionAudio } from "@/lib/audio/session-audio";
import { startPitchSampler } from "@/lib/audio/pitch";
import { gazeImportanceOf } from "@/lib/scenarios/gaze-importance";
import { GazeNudger, GazeWindow, disposePreloadedFaceLandmarker, preloadFaceLandmarker, startGazeSampler, type GazeSampler } from "@/lib/vision/gaze";
import { createLiveSTT, type LiveSTTClientConfig, type LiveSTTProvider } from "@/lib/stt/live";
import { MockLiveSTT } from "@/lib/stt/live/mock";
import { dropReason, isCharacterEcho, isPromptEcho } from "@/lib/stt/live/guard";
import { tokenizeTr } from "@/lib/metrics/normalize";
import { computeMetrics } from "@/lib/metrics";
import { approxWordsFromDialogue } from "@/lib/metrics/approx";
import { hasDirector, mmssFromSec, PHASE_LABEL } from "@/lib/labels";
import { CharacterPanel } from "./CharacterPanel";
import { EmotionLine } from "./EmotionLineLazy";
import { LiveTranscript } from "./LiveTranscript";
import { VoiceDraft } from "./VoiceDraft";
import { Countdown } from "./Countdown";
import { FirstSpeaker } from "./FirstSpeaker";
import { firstSpeaker } from "@/lib/labels";
import { FinishOverlay, type FinishStep } from "./FinishOverlay";
import { ListeningIndicator, type LoopStatus } from "./ListeningIndicator";
import { readAutoListen, readCoachPref, readConfirmSend } from "@/lib/auto-listen";
import { interviewerOpening } from "@/lib/labels";
import { occasionOf } from "@/lib/metrics/courtesy";
import { readCvPlan, useCvPlan } from "@/lib/cv/store";
import { TextModeChat } from "./TextModeChat";
import { TopBar } from "./TopBar";
import { CoachPanel } from "./CoachPanel";
import { liveNudge, type LiveNudge } from "@/lib/agents/coach-live";
import { CameraPreview, type CameraState } from "./CameraPreview";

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
  /** Mikrofon gerçekten ses veriyor mu (sessiz ya da kopmuş mikrofon uyarısı). */
  micWatch: MicWatch | null;
  /** Canlı yazıya çevirmeye giden mikrofon kopyası: kapatılınca STT sessizlik duyar (dinleme kapısı). */
  sttTrack: MediaStreamTrack | null;
  micOpen: boolean;
  /** speech_start geldi, speech_end henüz gelmedi. */
  userSpeaking: boolean;
  /** Sesi bekleyen karakter satırını ekranda gösterir (ses başlayınca ya da hiç çalmazsa). */
  revealLine: (() => void) | null;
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
  pendingBarge: PendingBarge | null;
  /** Cevabı henüz gelmemiş karakter isteği: kullanıcı cümlesine ek yaparsa iptal edilip birleşik metinle yeniden sorulur. */
  inflight: { ctrl: AbortController; line: DialogueLine } | null;
  /** Kullanıcının son susma anı (ms) — gecikme ölçümü. */
  userDoneAt: number | null;
  /** "Göndermeden önce onayla" açık mı (prova başında okunur). */
  confirmSend: boolean;
  /** Onay bekleyen sesli metin: karaktere henüz gitmedi. */
  draft: string;
  /** Her tur: kullanıcı sustu → karakter sesi duyuldu (ms). */
  turnLatencyMs: number[];
  /** Yönetmen ajanının son kararı: bir sonraki karakter isteğiyle sunucuya geri gönderilir. */
  direction: Direction | null;
  /** Süren yönetmen isteği (yenisi başlayınca ya da "Bitir"de iptal edilir). */
  directorCtrl: AbortController | null;
  /** Canlı koç açık mı (yalnızca bu sekmede, bellekte) ve süren koç isteği. */
  coachOn: boolean;
  /** Son verilen koç ipuçları (koç aynı şeyi tekrarlamasın). */
  coachPrev: string[];
  coachCtrl: AbortController | null;
}

/** Konuşurken çıkan anlık koç uyarısı, söz bitince bu kadar daha görünür. */
const NUDGE_LINGER_MS = 4000;
/** Karne kaydedildikten sonra karne sayfasına geçiş bu süre içinde olmazsa tam yüklemeyle gidilir. */
const REPORT_NAV_FALLBACK_MS = 12_000;
/** Kaydedilen karnenin adresi (sekmede): geçiş yeniden yüklemeyle kesilirse prova ekranı buradan karneye gider. */
const GO_REPORT_KEY = "prova-karneye-git";

/** Karakter sustuktan sonra bu süre içinde gelen metin hâlâ yankı şüphelisi. */
const ECHO_TAIL_MS = 1500;
/** Karakter konuşurken kullanıcı sesi bu kadar sürerse karakter cümlenin ortasında durup dinler. */
const BARGE_HOLD_MS = 600;
/** Kullanıcı sustuktan sonra metin bu süre içinde gelmezse ses gürültü sayılır, karakter devam eder. */
const BARGE_VERDICT_MS = 3000;

interface PendingBarge {
  t: number;
  turn: number;
  /** speech_end anı (metin speech_end'den SONRA gelir; doğrulanırsa timeline'a bu anla yazılır). */
  endT: number | null;
  holdTimer: number | null;
  verdictTimer: number | null;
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
  /** Onay bekleyen sesli metin (null: bekleyen yok). */
  const [draft, setDraft] = useState<string | null>(null);
  const [partial, setPartial] = useState("");
  const [emotion, setEmotion] = useState<Emotion>(scenario.character?.startEmotion ?? "sakin");
  const [intensity, setIntensity] = useState(0.4);
  const [curve, setCurve] = useState<{ t: number; mood: number }[]>([{ t: 0, mood: startMood }]);
  const [markers, setMarkers] = useState<{ t: number; label: string }[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  /** Mikrofon sorunu (sessiz/kopmuş): ekranda açıklama + yazılı moda geçiş düğmesi. */
  const [micProblem, setMicProblem] = useState<MicProblem | null>(null);
  /** Kullanıcıdan hiç konuşma gelmeden bitirildi: karne oluşturulmadı. */
  const [endedEmpty, setEndedEmpty] = useState(false);
  const [micOpen, setMicOpenState] = useState(true);
  /** Sesi henüz duyulmamış karakter satırı: ekranda gizli tutulur. */
  const [voicePending, setVoicePending] = useState<DialogueLine | null>(null);
  const [elapsed, setElapsed] = useState(0);
  // "Bitir"e basıldıktan sonra karnenin hangi adımda olduğu (null: konuşma sürüyor)
  const [finishing, setFinishing] = useState<{ steps: FinishStep[]; current: FinishStep } | null>(null);
  const [mockStt, setMockStt] = useState<MockLiveSTT | null>(null);
  const [camStream, setCamStream] = useState<MediaStream | null>(null);
  const [camState, setCamState] = useState<CameraState>("yukleniyor");
  const [gazeRatio, setGazeRatio] = useState<number | null>(null);
  // Konuşurken birkaç saniye kameraya bakılmadıysa kısa süreli hatırlatma
  const [gazeNudge, setGazeNudge] = useState(false);
  const gazeNudgeTimer = useRef<number | null>(null);
  // Yönetmen ajanının sahne evresi (yalnızca karakterli modlarda)
  const [phase, setPhase] = useState<DirectorPhase | null>(null);
  const [coachOn, setCoachOn] = useState(false);
  const [coachHint, setCoachHint] = useState<CoachHint | null>(null);
  const [coachProgress, setCoachProgress] = useState<CoachProgress | null>(null);
  const [nudge, setNudge] = useState<LiveNudge | null>(null);
  const directed = hasDirector(scenario);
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
            engine.current?.revealLine?.();
            const e = engine.current;
            if (!e || e.userDoneAt === null) return;
            // Kullanıcının susması → karakterin sesinin duyulması (VAD bekleme süresi hariç).
            const ms = Math.round(timeline.now() - e.userDoneAt);
            e.userDoneAt = null;
            e.turnLatencyMs.push(ms);
            console.info(`[prova-gecikme] tur ${turn}: kullanıcı sustu → karakter sesi ${ms} ms`);
          },
        }, `/clips/${scenario.character?.voice.voiceId ?? "leyla"}`),
        stt: null, recorder: null, stream: null, stopPitch: null, camStream: null, gaze: null, audioCtx: null, micWatch: null, revealLine: null, sttTrack: null, micOpen: true, userSpeaking: false,
        dialogue: [], turns: [], mood: startMood, emotion: scenario.character?.startEmotion ?? "sakin",
        queue: Promise.resolve(), finished: false,
        sttLog: [], lastCharEndAt: -Infinity, segmentDuringPlayback: false, pendingBarge: null, inflight: null,
        userDoneAt: null, confirmSend: false, draft: "", turnLatencyMs: [], direction: null, directorCtrl: null, coachOn: false, coachCtrl: null, coachPrev: [],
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

  // Sayfadan çıkarken kaynakları bırak. Fast Refresh/StrictMode'un efekt yeniden çalıştırmasında DEĞİL
  // (o durumda prova ortasında mikrofon duruyor ve ses hiç gitmiyordu): bkz. lib/use-real-unmount.ts
  // Karne kaydedilmiş ama geçiş sayfa yenilenmesiyle yarıda kalmışsa: doğrudan karneye git.
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(GO_REPORT_KEY);
      if (!raw) return;
      window.sessionStorage.removeItem(GO_REPORT_KEY);
      const note = JSON.parse(raw) as { url?: string; scenarioId?: string; at?: number };
      if (note.scenarioId === scenario.id && typeof note.url === "string" && note.url.startsWith("/report/") && Date.now() - (note.at ?? 0) < 2 * 60_000) {
        window.location.replace(note.url);
      }
    } catch {
      /* okunamadıysa yok say */
    }
  }, [scenario.id]);

  useRealUnmount(() => {
    try {
      window.sessionStorage.removeItem(GO_REPORT_KEY);
    } catch {
      /* yok say */
    }
    const e = engine.current;
    if (!e) return;
    e.finished = true; // yolda gelen karakter cevabı ne konuşulur ne yazılır
    e.sttTrack?.stop();
    e.player.dispose(); // sayfadan çıkınca karakterin sesi devam ediyordu
    void e.stt?.stop();
    e.stopPitch?.();
    e.micWatch?.stop();
    e.gaze?.stop();
    e.stream?.getTracks().forEach((t) => t.stop());
    e.camStream?.getTracks().forEach((t) => t.stop());
    void e.audioCtx?.close();
  });

  const pushLine = useCallback((line: DialogueLine) => {
    const e = getEngine();
    e.dialogue = [...e.dialogue, line];
    setDialogue(e.dialogue);
  }, [getEngine]);

  /**
   * Ses tanıma yanlış anladıysa kullanıcı cümlesini klavyeyle düzeltir. Satır nesnesi yerinde güncellenir:
   * tur işleyişi satırı kimliğiyle izliyor (geçmişin kesildiği yer, art arda cümlelerin birleşmesi).
   * Henüz karaktere gönderilmemişse düzeltilmiş metin gider; sonraki turlar zaten düzeltilmiş geçmişi görür.
   * Ses tanımanın ilk metni "original" olarak saklanır; konuşma hızı ve dolgu sesten ölçüldüğü için değişmez.
   */
  const editUserLine = useCallback((line: DialogueLine, text: string) => {
    const e = getEngine();
    if (e.finished || line.speaker !== "user" || !e.dialogue.includes(line)) return;
    if (line.original === undefined) line.original = line.text;
    line.text = text;
    if (line.text === line.original) delete line.original; // eski hâline döndürüldü
    e.dialogue = [...e.dialogue];
    setDialogue(e.dialogue);
  }, [getEngine]);

  /**
   * Yönetmen ajanı: karakter konuşurken arka planda bir sonraki tur için karar üretir (gecikme eklemez).
   * Karar bir sonraki /api/character isteğiyle gönderilir. Hata olursa konuşma yönetmensiz sürer.
   */
  const requestDirection = useCallback(() => {
    const e = getEngine();
    if (!directed || e.finished) return;
    e.directorCtrl?.abort();
    const ctrl = new AbortController();
    e.directorCtrl = ctrl;
    const history = e.dialogue.map(({ speaker, text, t, emotion }) => ({ speaker, text, t, emotion }));
    void fetch("/api/director", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ scenarioId: scenario.id, history, elapsedSec: Math.round(e.timeline.now() / 1000) }),
      signal: ctrl.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<{ direction: Direction | null }>) : null))
      .then((body) => {
        if (e.directorCtrl === ctrl) e.directorCtrl = null;
        if (ctrl.signal.aborted || e.finished || !body?.direction) return;
        e.direction = body.direction;
        setPhase(body.direction.phase);
      })
      .catch(() => undefined);
  }, [directed, getEngine, scenario.id]);

  /**
   * Canlı koç (isteğe bağlı): karakter cevap verince arka planda bir ipucu ister. Konuşmayı asla bekletmez;
   * yeni tur gelince eski istek iptal edilir. Koç kapalıyken hiç istek gitmez.
   */
  const requestCoach = useCallback(() => {
    const e = getEngine();
    if (!e.coachOn || e.finished) return;
    e.coachCtrl?.abort();
    const ctrl = new AbortController();
    e.coachCtrl = ctrl;
    const history = e.dialogue.map(({ speaker, text, t, emotion }) => ({ speaker, text, t, emotion }));
    void fetch("/api/coach", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ scenarioId: scenario.id, history, previous: e.coachPrev.slice(-3) }),
      signal: ctrl.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<{ hint: CoachHint | null; progress?: CoachProgress | null }>) : null))
      .then((body) => {
        if (e.coachCtrl === ctrl) e.coachCtrl = null;
        if (ctrl.signal.aborted || e.finished || !e.coachOn || !body) return;
        if (body.progress) setCoachProgress(body.progress);
        if (!body.hint) return;
        e.coachPrev = [...e.coachPrev, body.hint.hint].slice(-5);
        setCoachHint(body.hint);
      })
      .catch(() => undefined);
  }, [getEngine, scenario.id]);

  /** Dinleme kapısı: kapalıyken STT yalnızca sessizlik duyar (karakterin sesi de söz sayılmaz). */
  const setMic = useCallback((e: Engine, open: boolean) => {
    e.micOpen = open;
    if (e.sttTrack) e.sttTrack.enabled = open;
    if (!open) e.userSpeaking = false;
    setMicOpenState(open);
  }, []);

  /** Siyah daire: dinlerken basınca söz biter; kapalıyken basınca dinleme başlar (karakter konuşuyorsa susar). */
  const pressListen = useCallback(() => {
    const e = getEngine();
    if (e.finished || !e.stt) return;
    if (e.micOpen) {
      const wasSpeaking = e.userSpeaking;
      setMic(e, false); // STT sessizlik duyar → söz kısa sürede kapanır, metin gelir
      if (wasSpeaking) setStatus("dusunuyor");
      return;
    }
    if (e.player.isPlaying) {
      const idx = e.dialogue.map((l) => l.speaker).lastIndexOf("character");
      if (idx >= 0) {
        e.dialogue = e.dialogue.map((l, i) => (i === idx ? { ...l, interrupted: true } : l));
        setDialogue(e.dialogue);
      }
      if (e.player.playingTurn !== null) e.timeline.push({ t: e.timeline.now(), type: "barge_in", turn: e.player.playingTurn });
      e.player.bargeIn();
    }
    setMic(e, true);
    setStatus("dinliyor");
  }, [getEngine, setMic]);

  const toggleCoach = useCallback((on: boolean) => {
    const e = getEngine();
    e.coachOn = on;
    setCoachOn(on);
    if (!on) {
      e.coachCtrl?.abort();
      e.coachCtrl = null;
      setCoachHint(null);
      setNudge(null);
    }
  }, [getEngine]);

  // Anlık uyarı söz bitince biraz daha görünür, sonra kaybolur. Sıradaki hamle ipucu kullanıcı cevap verene kadar kalır.
  useEffect(() => {
    if (!nudge || partial) return;
    const id = setTimeout(() => setNudge(null), NUDGE_LINGER_MS);
    return () => clearTimeout(id);
  }, [nudge, partial]);

  /** Karakter turu: /api/character → duygu çizgisi → /api/tts. */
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
    const line: DialogueLine = { speaker: "character", text: turn.text, t, emotion: turn.emotion, mood: turn.mood };
    // Satır konuşma geçmişine hemen girer (sıradaki istek için), ama ekranda ses duyulunca görünür:
    // önceden yazı 2–3 sn önce gelip ses arkadan geliyordu.
    setVoicePending(line);
    pushLine(line);
    requestDirection();
    requestCoach();

    // TTS isteği hemen başlar; ses inerken çalmaya başlanır.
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
    e.revealLine = () => setVoicePending((p) => (p === line ? null : p));
    // Hazır duygu klibi çalınmaz: cümleden kopuk "hmm"/iç çekme sesleri yapay duyuluyordu. Duygu sesin tonunda.
    await e.player.playTurn(turnNo, turn.emotion, null, ttsUrl);
    e.revealLine?.(); // ses hiç çalmadıysa (hata, kesinti) yazı yine görünür
    e.revealLine = null;
    if (url) URL.revokeObjectURL(url);
    if (!e.finished) {
      setStatus("dinliyor");
      if (readAutoListen()) setMic(e, true); // otomatik dinleme: karakter susunca mikrofon dinler
    }
  }, [getEngine, pushLine, requestDirection, requestCoach, scenario.id, setMic]);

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
    // Gönderilmemiş sesli metin de söylenmiş sayılır: karaktere gitmez ama transkripte ve karneye girer.
    if (e.draft.trim()) {
      e.dialogue = [...e.dialogue, { speaker: "user", text: e.draft.trim(), t: e.timeline.now() }];
      setDialogue(e.dialogue);
    }
    e.draft = "";
    setDraft(null);
    // Süre ve konuşma hemen durur: sayaç donar, karakter susar, mikrofon dinlemeyi bırakır.
    setElapsed(Math.round(e.timeline.now() / 1000));
    const steps: FinishStep[] = e.recorder ? ["durdu", "yazi", "degerlendirme", "kayit"] : ["durdu", "degerlendirme", "kayit"];
    const step = (current: FinishStep) => setFinishing({ steps, current });
    step("durdu");
    setStatus("bitiyor");
    setPartial("");
    e.player.bargeIn();
    e.directorCtrl?.abort();
    e.directorCtrl = null;
    e.coachCtrl?.abort();
    e.coachCtrl = null;
    setCoachHint(null);
    await e.stt?.stop().catch(() => undefined);
    e.stopPitch?.();
    e.micWatch?.stop();
    e.micWatch = null;
    stopCamera(e);
    // Kullanıcıdan tek cümle gelmediyse yapay zekâ değerlendirmesi anlamsız (ve 30–40 sn sürüyordu): karne oluşturulmaz.
    if (!e.dialogue.some((l) => l.speaker === "user")) {
      await e.recorder?.stop().catch(() => undefined);
      e.stream?.getTracks().forEach((t) => t.stop());
      setFinishing(null);
      setStatus("bitiyor");
      setEndedEmpty(true);
      return;
    }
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
      context: scenario.context,
      gazeImportance: gazeImportanceOf({ mode: scenario.mode, context: scenario.context, channel: scenario.channel, gazeImportance: scenario.gazeImportance }),
      occasion: occasionOf({ title: scenario.title, brief: scenario.brief }),
      counterpart: { name: characterName, honorific: scenario.counterpartId === "erkek" ? "Bey" : scenario.counterpartId === "kadin" ? "Hanım" : undefined },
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
      // Sunucunun karne mührü: kayıtta karnenin değiştirilmediği bununla doğrulanır.
      const seal = evRes.headers.get("x-prova-karne-muhru") ?? "";
      step("kayit");
      const saveRes = await fetch("/api/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scenarioId: scenario.id, inputMode: mode, dialogue: e.dialogue, words, timeline: e.timeline.events, metrics, evaluation, seal, sttLog: e.sttLog.slice(-500), turnLatencyMs: e.turnLatencyMs }),
      });
      if (!saveRes.ok) throw new Error((await saveRes.json().catch(() => ({}))).error ?? "Karne kaydedilemedi");
      const saved = (await saveRes.json()) as { id: string };
      if (recording) keepSessionAudio(saved.id, recording);
      const reportUrl = `/report/${saved.id}`;
      // Karneye gidileceği sekmede not edilir: geçiş sırasında sayfa yeniden yüklenirse (geliştirmede derleme sonrası
      // "full reload") prova ekranı açılır açılmaz karneye yönlendirir. Gerçek geçişte ekran kapanırken not silinir.
      try {
        window.sessionStorage.setItem(GO_REPORT_KEY, JSON.stringify({ url: reportUrl, scenarioId: scenario.id, at: Date.now() }));
      } catch {
        /* gizli pencere vb.: yalnızca yedek zamanlayıcı kalır */
      }
      router.push(reportUrl);
      // Güvenlik ağı: istemci tarafı geçiş yarıda kalırsa (geliştirmede derleme sırasında oluyordu) "Karne kaydediliyor"
      // ekranında sonsuza kadar beklenmesin; karne kaydedildiği için sayfa doğrudan açılır.
      window.setTimeout(() => {
        if (window.location.pathname.startsWith("/session/")) window.location.assign(reportUrl);
      }, REPORT_NAV_FALLBACK_MS);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Karne üretilemedi");
      setFinishing(null);
      e.finished = false;
      setStatus("dinliyor");
    }
  }, [characterName, getEngine, router, scenario.brief, scenario.channel, scenario.context, scenario.counterpartId, scenario.gazeImportance, scenario.id, scenario.mode, scenario.title, stopCamera]);

  /**
   * Kullanıcı cümlesi geldi (STT final ya da yazılı mod). Turlar sırayla işlenir.
   * Karakter henüz cevap vermeden kullanıcı sözüne devam ederse (VAD cümleyi ikiye böldü ya da kullanıcı ekleme yaptı)
   * bekleyen istek iptal edilir ve iki parça tek cümle olarak sorulur: karakter her parçaya ayrı cevap vermez.
   */
  const handleUserText = useCallback((text: string) => {
    const e = getEngine();
    if (e.finished || !text.trim()) return;
    setCoachHint(null); // ipucu bu tur içindi; kullanıcı cevap verdi
    let userLine: DialogueLine = { speaker: "user", text: text.trim(), t: e.timeline.now() };
    if (!e.stt) e.userDoneAt = userLine.t; // yazılı mod: gönderme anı (sesli modda speech_end anı kullanılır)
    if (e.inflight) {
      const prev = e.inflight.line;
      e.inflight.ctrl.abort();
      e.inflight = null;
      userLine = { ...prev, text: `${prev.text} ${userLine.text}` };
      e.dialogue = e.dialogue.filter((l) => l !== prev);
    }
    const ctrl = new AbortController();
    const line = userLine;
    e.inflight = { ctrl, line };
    pushLine(line);
    setPartial("");
    e.queue = e.queue.then(async () => {
      if (ctrl.signal.aborted || e.finished) return;
      // Geçmiş istek anında alınır: önceki karakter cevabı (sırada beklerken eklenmiş olsa da) dahil olsun.
      const history = e.dialogue.slice(0, Math.max(0, e.dialogue.indexOf(line)));
      setStatus("dusunuyor");
      try {
        const res = await fetch("/api/character", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            scenarioId: scenario.id, history, userText: line.text, prevMood: e.mood,
            cv: scenario.needsCv ? readCvPlan(scenario.baseId ?? scenario.id) : undefined,
            direction: e.direction, elapsedSec: Math.round(e.timeline.now() / 1000),
          }),
          signal: ctrl.signal,
        });
        const turn = (await res.json()) as CharacterTurn;
        if (ctrl.signal.aborted) return;
        if (e.inflight?.ctrl === ctrl) e.inflight = null;
        await speakCharacter(turn);
        if (turn.end) {
          setNotice(`${characterName} konuşmayı bitirdi. Karne hazırlanıyor…`);
          await finish();
        }
      } catch {
        if (ctrl.signal.aborted) return; // kullanıcı cümlesine ekleme yaptı; birleşik istek zaten sırada
        if (e.inflight?.ctrl === ctrl) e.inflight = null;
        setNotice("Karakter cevap veremedi, tekrar deneyin.");
        setStatus("dinliyor");
      }
    });
  }, [characterName, finish, getEngine, pushLine, scenario.id, scenario.baseId, scenario.needsCv, speakCharacter]);

  /** Onay bekleyen sesli metni karaktere gönderir (kullanıcı düzeltmiş olabilir). Gecikme ölçümü gönderme anından başlar. */
  const sendDraft = useCallback(() => {
    const e = getEngine();
    const text = e.draft.replace(/\s+/g, " ").trim();
    e.draft = "";
    setDraft(null);
    if (!text || e.finished) return;
    e.userDoneAt = e.timeline.now();
    handleUserText(text);
  }, [getEngine, handleUserText]);

  /** Onay bekleyen sesli metni atar ("tekrar söyleyeceğim"). */
  const discardDraft = useCallback(() => {
    const e = getEngine();
    e.draft = "";
    setDraft(null);
    if (!e.finished && e.stt && !readAutoListen()) setMic(e, true); // elle dinlemede yeniden söylemek için mikrofon açılır
  }, [getEngine, setMic]);

  const changeDraft = useCallback((text: string) => {
    getEngine().draft = text;
    setDraft(text);
  }, [getEngine]);

  const switchToText = useCallback(async (reason?: string) => {
    const e = getEngine();
    await e.stt?.stop().catch(() => undefined);
    e.stt = null;
    e.micWatch?.stop();
    e.micWatch = null;
    setMicProblem(null);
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
      // Hatırlatma senaryoya göre: mülakatta daha erken uyarır; sofra, pazarlık ve telefonda hiç uyarmaz.
      const importance = gazeImportanceOf(scenario);
      const nudger = importance === "yuksek" ? new GazeNudger(30, 0.5) : importance === "normal" ? new GazeNudger() : null;
      const sampler = await startGazeSampler(video, (atCamera) => {
        e.timeline.push({ t: e.timeline.now(), type: "gaze", atCamera });
        win.push(atCamera);
        setGazeRatio(win.ratio);
        if (nudger?.push(atCamera, e.userSpeaking, Date.now())) {
          setGazeNudge(true);
          if (gazeNudgeTimer.current) window.clearTimeout(gazeNudgeTimer.current);
          gazeNudgeTimer.current = window.setTimeout(() => setGazeNudge(false), 4000);
        }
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
  useRealUnmount(() => countdownTimers.current.forEach((t) => window.clearTimeout(t)));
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
    toggleCoach(readCoachPref()); // Prova ayarları (vaka sayfası)
    getEngine().confirmSend = readConfirmSend();
    if (inputMode === "voice") {
      try {
        e.stream = await getMicStream();
        e.recorder = new SessionRecorder(e.stream);
        e.recorder.start();
        e.timeline.reset();
        const stt = createLiveSTT(live, () => e.timeline.now());
        const lastCharText = () => [...e.dialogue].reverse().find((l) => l.speaker === "character")?.text ?? null;
        const inEchoWindow = () => e.player.isPlaying || e.timeline.now() - e.lastCharEndAt < ECHO_TAIL_MS;
        const clearBargeTimers = (b: PendingBarge) => {
          if (b.holdTimer !== null) window.clearTimeout(b.holdTimer);
          if (b.verdictTimer !== null) window.clearTimeout(b.verdictTimer);
        };
        /** Yankı/gürültüymüş: araya girme sayılmaz, karakter kaldığı yerden devam eder. */
        const rejectBarge = () => {
          const b = e.pendingBarge;
          if (!b) return;
          clearBargeTimers(b);
          e.pendingBarge = null;
          e.player.resume();
        };
        /** Gerçek konuşma doğrulandı: karakter susar, kullanıcının sözü sayılır. */
        const confirmBarge = () => {
          const b = e.pendingBarge;
          if (!b) return;
          clearBargeTimers(b);
          e.pendingBarge = null;
          e.timeline.push({ t: b.t, type: "user_speech_start" });
          e.timeline.push({ t: b.t, type: "barge_in", turn: b.turn });
          if (b.endT !== null) {
            e.timeline.push({ t: b.endT, type: "user_speech_end" });
            e.userDoneAt = b.endT;
          }
          setMarkers((m) => [...m, { t: b.t / 1000, label: "araya girme" }]);
          // Karakter cümlesini bitiremedi: bir sonraki cevabında bunu bilsin (aynı cümleyi baştan tekrarlamasın).
          const idx = e.dialogue.map((l) => l.speaker).lastIndexOf("character");
          if (idx >= 0 && e.player.isPlaying) {
            e.dialogue = e.dialogue.map((l, i) => (i === idx ? { ...l, interrupted: true } : l));
            setDialogue(e.dialogue);
          }
          e.player.bargeIn();
          setStatus(b.endT !== null ? "dusunuyor" : "dinliyor");
        };
        stt.on("speech_start", (t) => {
          if (e.player.isPlaying && e.player.playingTurn !== null) {
            // Karakter konuşurken ses: kullanıcı mı, hoparlör yankısı mı? Metin gelince karar verilir.
            // Bu arada gerçek bir insan gibi davran: önce sesini kıs, konuşma sürerse cümlenin ortasında dur.
            if (e.pendingBarge) clearBargeTimers(e.pendingBarge);
            e.segmentDuringPlayback = true;
            e.player.duck();
            e.pendingBarge = {
              t, turn: e.player.playingTurn, endT: null, verdictTimer: null,
              holdTimer: window.setTimeout(() => e.player.hold(), BARGE_HOLD_MS),
            };
            setStatus("dinliyor");
            return;
          }
          e.segmentDuringPlayback = inEchoWindow();
          e.userSpeaking = true;
          e.timeline.push({ t, type: "user_speech_start" });
          setStatus("dinliyor");
        });
        stt.on("speech_end", (t) => {
          const b = e.pendingBarge;
          if (b) {
            // Metin speech_end'den sonra gelir; karar onu bekler. Hiç gelmezse gürültü sayılır.
            b.endT = t;
            if (b.verdictTimer === null) b.verdictTimer = window.setTimeout(rejectBarge, BARGE_VERDICT_MS);
            return;
          }
          e.userSpeaking = false;
          e.timeline.push({ t, type: "user_speech_end" });
          e.userDoneAt = t;
          setStatus("dusunuyor");
          if (!readAutoListen()) setMic(e, false); // elle dinleme: söz bitti, yeniden basılana kadar dinlemez
        });
        stt.on("partial", (text) => {
          const echoWin = e.segmentDuringPlayback || inEchoWindow();
          if (isPromptEcho(text) || isCharacterEcho(text, lastCharText(), echoWin)) {
            setPartial("");
            return;
          }
          // Karakterin cümlesinde olmayan kelimeler → gerçekten kullanıcı konuşuyor: araya girme.
          if (e.pendingBarge && tokenizeTr(text).length >= 2) confirmBarge();
          if (!e.pendingBarge) {
            setPartial(text);
            // Canlı koç: cümle bitmeden anlık uyarı (plaza dili, "sen", dolgu, uzun konuşma). Dil modeli yok.
            if (e.coachOn) {
              const n = liveNudge(text, { stage: scenario.mode === "sahne" });
              if (n) setNudge(n);
            }
          }
        });
        stt.on("final", (text) => {
          const duringPlayback = e.segmentDuringPlayback || inEchoWindow();
          const reason = dropReason(text, lastCharText(), duringPlayback);
          e.sttLog.push({ t: e.timeline.now(), text, dropped: reason, duringPlayback });
          if (reason) {
            // Gürültü / yankı / model uydurması: kullanıcı cümlesi sayma, karakter devam etsin.
            rejectBarge();
            setPartial("");
            if (!e.finished && !e.player.isPlaying) {
              setStatus("dinliyor");
              if (readAutoListen()) setMic(e, true);
            }
            return;
          }
          confirmBarge();
          if (e.confirmSend) {
            // Karaktere hemen gitmez: ekranda bekler; kullanıcı düzeltip "Gönder"e basar. Konuşmaya devam ederse eklenir.
            e.draft = e.draft ? `${e.draft} ${text.trim()}` : text.trim();
            setDraft(e.draft);
            setPartial("");
            setStatus("dinliyor");
            if (readAutoListen()) setMic(e, true);
            return;
          }
          handleUserText(text);
        });
        stt.on("error", () => void switchToText("Canlı ses bağlantısı koptu; yazılı moda geçildi. Karakter ve karne aynı şekilde çalışır."));
        // STT'ye ayrı bir kopya gider: dinleme dairesi yalnızca onu açıp kapatır; kayıt ve mikrofon uyarısı asıl izden sürer.
        const sttStream = new MediaStream(e.stream.getAudioTracks().map((tr) => tr.clone()));
        e.sttTrack = sttStream.getAudioTracks()[0] ?? null;
        setMic(e, readAutoListen()); // elle dinlemede ilk söz için de daireye basılır
        await stt.start(sttStream);
        e.stt = stt;
        if (stt instanceof MockLiveSTT) setMockStt(stt);
        e.micWatch = watchMic(e.stream, (p) => {
          if (!e.finished) setMicProblem(p);
        });
        if (scenario.mode === "sahne") {
          e.audioCtx = new AudioContext();
          // Geri sayımdan sonra (kullanıcı hareketi dışında) oluşan bağlam askıda başlayabilir; askıdaki bağlam yalnızca sıfır okur.
          void e.audioCtx.resume().catch(() => undefined);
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
      await speakCharacter({ emotion: "sakin", intensity: 0.2, mood: startMood, clip: null, text: (scenario.needsCv ? readCvPlan(scenario.baseId ?? scenario.id)?.opening : null) ?? interviewerOpening(scenario), end: false });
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
  const cvPlan = useCvPlan(scenario.baseId ?? scenario.id);
  const cvMissing = !!scenario.needsCv && !cvPlan;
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
          <button className="btn-outline" onClick={() => void switchToText()} data-testid="switch-text"><span className="sm:hidden">Yazılı</span><span className="hidden sm:inline">Yazılı moda geç</span></button>
        )}
        <button className="btn-primary" onClick={() => void finish()} disabled={!started || status === "bitiyor"} data-testid="finish">
          Bitir<span className="hidden sm:inline"> · karneyi al</span>
        </button>
      </TopBar>

      {micProblem && inputMode === "voice" && !endedEmpty && (
        <div className="mx-6 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 md:mx-12" data-testid="mic-problem" role="alert">
          <span className="flex-1">{micProblemMessage(micProblem)}</span>
          <button type="button" className="rounded-full border border-red-300 bg-white px-4 py-1.5 text-sm font-semibold text-red-900 transition-colors hover:bg-red-100" onClick={() => void switchToText()} data-testid="mic-problem-text">Yazılı moda geç</button>
        </div>
      )}
      {notice && (
        <div className="mx-6 mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900 md:mx-12" data-testid="notice" role="status">
          {notice}
        </div>
      )}

      {/* Sol: kim konuşuyor ve duygusu nasıl değişiyor. Sağ: kamera, transkript, kontroller. Her şey kaydırmadan görünür. */}
      {/* Telefonda tek sütun: karakter → transkript ve dinleme düğmesi → koç → duygu çizgisi (sol panel "contents" olur). */}
      <main className="grid min-h-0 flex-1 auto-rows-max grid-cols-[minmax(0,1fr)] gap-4 overflow-y-auto px-4 py-4 md:auto-rows-auto md:grid-cols-[minmax(300px,1fr)_2.2fr] md:gap-6 md:overflow-hidden md:px-12 md:py-6">
        <div className="contents md:flex md:min-h-0 md:flex-col md:gap-4" data-tour="sol-panel">
          <div className="order-1 md:order-none">
          <CharacterPanel name={characterName} avatar={scenario.character?.avatar ?? scenario.interviewer?.avatar} emotion={emotion} intensity={intensity} speaking={status === "konusuyor"} hasAvatar />
          </div>
          {scenario.mode !== "sahne" && (
            <p className="order-4 rounded-xl md:order-none border-l-4 border-petrol bg-surface px-4 py-2 text-sm text-muted">
              Konuşurken onun sözünü kesersen bu “araya girme” sayılır.
            </p>
          )}
          <div className="order-4 md:order-none">
            <EmotionLine points={curve} markers={markers} height={110} characterName={characterName} />
          </div>
          <div className="order-4 flex flex-wrap items-center gap-2 text-xs text-muted md:order-none">
            {directed && phase && (
              <span className="chip" data-testid="director-phase" title="Yönetmen ajanı konuşmanın akışını izliyor">Konuşma evresi · {PHASE_LABEL[phase]}</span>
            )}
          </div>
          {coachOn && started && <div className="order-3 md:order-none"><CoachPanel framework={scenario.framework} hint={coachHint} progress={coachProgress} nudge={nudge} /></div>}
        </div>
        <div className="order-2 flex min-h-0 flex-col gap-4 md:order-none" data-tour="sag-panel">
          {camera && started && inputMode === "voice" && camStream && (
            <CameraPreview stream={camStream} state={camState} ratio={gazeRatio} nudge={gazeNudge} importance={gazeImportanceOf(scenario)} />
          )}
          <LiveTranscript lines={voicePending ? dialogue.filter((l) => l !== voicePending) : dialogue} partial={partial} characterName={characterName} onEditUser={finishing ? undefined : editUserLine} />
          {draft !== null && !finishing && <VoiceDraft text={draft} onChange={changeDraft} onSend={sendDraft} onDiscard={discardDraft} />}
          {endedEmpty ? (
            <div className="card flex flex-col items-center gap-3 p-6 text-center" data-testid="ended-empty">
              <p className="text-lg font-semibold">Sizden hiç konuşma algılanmadı</p>
              <p className="max-w-md text-sm text-muted">
                Bu yüzden karne oluşturulmadı. Mikrofonunuzun doğru seçildiğini ve açık olduğunu kontrol edip tekrar deneyin;
                isterseniz yazarak da prova yapabilirsiniz.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className="btn-primary px-5 py-2" onClick={() => window.location.reload()} data-testid="ended-empty-retry">Tekrar dene</button>
                <button type="button" className="btn-outline px-5 py-2" onClick={() => window.location.assign(`/session/${scenario.id}?giris=yazi`)} data-testid="ended-empty-text">Yazılı modla dene</button>
              </div>
            </div>
          ) : !started && cvMissing ? (
            <div className="card flex flex-col items-center gap-3 p-6 text-center" data-testid="cv-missing">
              <p className="text-lg font-semibold">Önce CV'nizi yükleyin</p>
              <p className="max-w-md text-sm text-muted">Bu mülakatta sorular CV'nize göre hazırlanır. Vaka sayfasında CV'nizi yükleyip buradan başlayın.</p>
              <a href={`/case/${scenario.id}`} className="btn-primary px-5 py-2">CV yükle</a>
            </div>
          ) : !started ? (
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
                micOpen={micOpen}
                onPress={pressListen}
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
