// Tek bir telefon görüşmesinin akışı (tarayıcıda, bot sayfasında çalışır):
//   1) Çağrı açılır, sistem sesi kısa aydınlatmayı okur, arayandan "evet" / 1 tuşu beklenir.
//   2) Rıza gelince karakter telefonu açmış gibi konuşmaya başlar; konuşma döngüsü web provasıyla aynı uçları kullanır
//      (/api/character, /api/tts, /api/director).
//   3) Arayan kapatınca (ya da karakter vedalaşınca / süre dolunca) karne üretilir ve kaydedilir.
// Gizlilik: rızadan önce kayıt yapılmaz, konuşma metni saklanmaz; arayan numarası hiçbir isteğe girmez.
import type { CharacterTurn, CharacterTurnLog, DialogueLine, Direction, Emotion, Evaluation, Scenario, SttLogEntry, WhisperWord } from "@/lib/types";
import { SessionTimeline } from "@/lib/timeline";
import { CharacterPlayer } from "@/lib/audio/player";
import { streamingAudioUrl } from "@/lib/audio/stream-url";
import { SessionRecorder } from "@/lib/audio/recorder";
import { createLiveSTT, type LiveSTTClientConfig, type LiveSTTProvider } from "@/lib/stt/live";
import { dropReason, isCharacterEcho, isPromptEcho } from "@/lib/stt/live/guard";
import { tokenizeTr } from "@/lib/metrics/normalize";
import { computeMetrics } from "@/lib/metrics";
import { approxWordsFromDialogue } from "@/lib/metrics/approx";
import { hasDirector, interviewerOpening } from "@/lib/labels";
import type { FinishStep } from "@/components/FinishOverlay";
import type { PhoneAudio } from "./audio";
import type { IncomingCall } from "./sip";
import {
  PHONE_ACCEPTED, PHONE_DECLINED, PHONE_GOODBYE_TIME, PHONE_NOTICE, PHONE_NOTICE_REPEAT,
  classifyConsentReply, classifyDtmf, phoneOpening, type ConsentReply,
} from "./consent";

export type CallPhase = "aciliyor" | "riza" | "konusma" | "karne" | "bitti";

export interface CallResult {
  reportId: string | null;
  /** Karne yoksa nedeni (rıza verilmedi, konuşma olmadı, hata). */
  reason?: string;
  durationSec: number;
}

export interface CallUi {
  onPhase(p: CallPhase): void;
  onDialogue(lines: DialogueLine[]): void;
  onPartial(text: string): void;
  onEmotion(e: Emotion, mood: number): void;
  onNotice(msg: string): void;
  onLatency(ms: number): void;
  /** Kapanıştan sonra karnenin hangi adımda olduğu (web provasındaki "Karnen hazırlanıyor" ekranı). */
  onFinishStep?(step: FinishStep, durationSec: number): void;
}

export interface CallOptions {
  scenario: Scenario;
  characterName: string;
  startMood: number;
  live: LiveSTTClientConfig;
  audio: PhoneAudio;
  call: IncomingCall;
  ui: CallUi;
}

/** Rıza cevabı için bekleme (aydınlatma bittikten sonra). Bir kez tekrar sorulur, sonra kapatılır. */
const CONSENT_WAIT_MS = 10_000;
/** Telefon hattında yankı yok denecek kadar az: araya girmeye daha çabuk karar verilir. */
const BARGE_HOLD_MS = 400;
const BARGE_VERDICT_MS = 2500;
/** Karakter vedalaşınca kapatmadan önce kısa bekleme (son hece kesilmesin). */
const HANGUP_GRACE_MS = 700;

export class PhoneCallEngine {
  private readonly timeline = new SessionTimeline();
  private readonly player: CharacterPlayer;
  private stt: LiveSTTProvider | null = null;
  private recorder: SessionRecorder | null = null;
  private callerStream: MediaStream | null = null;
  private phase: CallPhase = "aciliyor";
  private dialogue: DialogueLine[] = [];
  private turns: CharacterTurnLog[] = [];
  private sttLog: SttLogEntry[] = [];
  private turnLatencyMs: number[] = [];
  private mood: number;
  private queue: Promise<void> = Promise.resolve();
  private inflight: { ctrl: AbortController; line: DialogueLine } | null = null;
  private direction: Direction | null = null;
  private directorCtrl: AbortController | null = null;
  private pendingBarge: { t: number; turn: number; endT: number | null; hold: number | null; verdict: number | null } | null = null;
  private userDoneAt: number | null = null;
  private lastCharEndAt = -Infinity;
  private consent: { method: "soz" | "tus"; at: string } | null = null;
  private consentResolve: ((r: ConsentReply, method: "soz" | "tus") => void) | null = null;
  private consentMethod: "soz" | "tus" = "soz";
  private ended = false;
  private limitTimer: number | null = null;
  private endedResolve: (() => void) | null = null;
  private readonly endedPromise: Promise<void>;

  constructor(private readonly o: CallOptions) {
    this.mood = o.startMood;
    this.endedPromise = new Promise((r) => (this.endedResolve = r));
    this.player = new CharacterPlayer({
      // Tur 0 = sistem sesi (aydınlatma, veda): karakter konuşması sayılmaz, ölçüme girmez.
      onStart: (turn, emo) => {
        if (turn > 0) this.timeline.mark({ type: "char_audio_start", turn, emotion: emo });
      },
      onEnd: (turn, emo) => {
        if (turn === 0) return;
        this.timeline.mark({ type: "char_audio_end", turn, emotion: emo });
        this.lastCharEndAt = this.timeline.now();
      },
      onVoiceStart: () => {
        if (this.userDoneAt === null) return;
        const ms = Math.round(this.timeline.now() - this.userDoneAt);
        this.userDoneAt = null;
        this.turnLatencyMs.push(ms);
        o.ui.onLatency(ms);
      },
      onElement: (a) => o.audio.routeElement(a),
    });
    o.call.onEnded(() => this.onCallEnded());
    o.call.onDtmf((tone) => this.consentResolve?.(classifyDtmf(tone), "tus"));
  }

  private setPhase(p: CallPhase) {
    this.phase = p;
    this.o.ui.onPhase(p);
  }

  /** Görüşmeyi baştan sona yürütür; karne kimliğiyle (ya da nedeniyle) biter. */
  async run(): Promise<CallResult> {
    const startedAt = Date.now();
    try {
      const remote = await this.o.call.answer(this.o.audio.outgoingStream);
      this.callerStream = this.o.audio.attachRemote(remote);
      await this.startStt(this.callerStream);
      this.setPhase("riza");
      const reply = await this.askConsent();
      if (reply !== "evet") {
        if (!this.ended) {
          await this.say(PHONE_DECLINED);
          this.hangup();
        }
        return this.done({ reportId: null, reason: this.ended ? "Arayan rıza vermeden kapattı" : "Arayan rıza vermedi", durationSec: 0 });
      }
      await this.startConversation();
      await this.endedPromise;
      const durationSec = Math.round(this.timeline.now() / 1000);
      return this.done({ ...(await this.produceReport()), durationSec });
    } catch (err) {
      this.hangup();
      return this.done({ reportId: null, reason: err instanceof Error ? err.message : "Görüşme başlatılamadı", durationSec: Math.round((Date.now() - startedAt) / 1000) });
    }
  }

  private done(r: CallResult): CallResult {
    this.cleanup();
    this.setPhase("bitti");
    return r;
  }

  // ── Rıza ────────────────────────────────────────────────────────────────

  private askConsent(): Promise<ConsentReply> {
    return new Promise((resolve) => {
      let timer: number | null = null;
      let asked = 0;
      const finish = (r: ConsentReply) => {
        if (timer !== null) window.clearTimeout(timer);
        this.consentResolve = null;
        resolve(r);
      };
      this.consentResolve = (r, method) => {
        if (r === null) return; // anlaşılmayan cevap: beklemeye devam
        this.consentMethod = method;
        this.player.bargeIn(); // "evet" aydınlatma bitmeden söylendiyse okumayı kes
        finish(r);
      };
      const prompt = async () => {
        asked += 1;
        await this.say(asked === 1 ? PHONE_NOTICE : PHONE_NOTICE_REPEAT);
        if (!this.consentResolve) return;
        timer = window.setTimeout(() => (asked < 2 ? void prompt() : finish("hayir")), CONSENT_WAIT_MS);
      };
      void prompt();
      void this.endedPromise.then(() => this.consentResolve && finish(null));
    });
  }

  // ── Konuşma ─────────────────────────────────────────────────────────────

  private async startConversation() {
    this.consent = { method: this.consentMethod, at: new Date().toISOString() };
    await this.say(PHONE_ACCEPTED);
    if (this.ended) return;
    // Ölçüm ve kayıt rızadan SONRA başlar: aydınlatma bölümü karneye ve kayda girmez.
    this.timeline.reset();
    if (this.callerStream) {
      this.recorder = new SessionRecorder(this.callerStream);
      this.recorder.start();
    }
    this.setPhase("konusma");
    const s = this.o.scenario;
    const limitMs = (s.durationMin + 1) * 60_000;
    this.limitTimer = window.setTimeout(() => void this.timeUp(), limitMs);
    const opening = s.mode === "sahne" ? interviewerOpening(s) : phoneOpening(this.o.characterName, s.mode);
    await this.speakCharacter({ emotion: s.character?.startEmotion ?? "sakin", intensity: 0.3, mood: this.o.startMood, clip: null, text: opening, end: false });
  }

  private async timeUp() {
    if (this.ended || this.phase !== "konusma") return;
    this.o.ui.onNotice("Süre doldu; görüşme kapatılıyor.");
    this.player.bargeIn();
    await this.say(PHONE_GOODBYE_TIME);
    this.hangup();
  }

  private async startStt(stream: MediaStream) {
    const stt = createLiveSTT(this.o.live, () => this.timeline.now());
    const lastCharText = () => [...this.dialogue].reverse().find((l) => l.speaker === "character")?.text ?? null;
    const inEchoWindow = () => this.player.isPlaying || this.timeline.now() - this.lastCharEndAt < 800;

    stt.on("speech_start", (t) => {
      if (this.phase !== "konusma") return;
      if (this.player.isPlaying && this.player.playingTurn !== null) {
        this.clearBarge();
        this.player.duck();
        this.pendingBarge = { t, turn: this.player.playingTurn, endT: null, verdict: null, hold: window.setTimeout(() => this.player.hold(), BARGE_HOLD_MS) };
        return;
      }
      this.timeline.push({ t, type: "user_speech_start" });
    });
    stt.on("speech_end", (t) => {
      if (this.phase !== "konusma") return;
      const b = this.pendingBarge;
      if (b) {
        b.endT = t;
        if (b.verdict === null) b.verdict = window.setTimeout(() => this.rejectBarge(), BARGE_VERDICT_MS);
        return;
      }
      this.timeline.push({ t, type: "user_speech_end" });
      this.userDoneAt = t;
    });
    stt.on("partial", (text) => {
      if (this.phase !== "konusma") return;
      if (isPromptEcho(text) || isCharacterEcho(text, lastCharText(), inEchoWindow())) return;
      if (this.pendingBarge && tokenizeTr(text).length >= 2) this.confirmBarge();
      if (!this.pendingBarge) this.o.ui.onPartial(text);
    });
    stt.on("final", (text) => {
      if (this.phase === "riza") {
        // Rıza cevabı: metin saklanmaz, yalnızca sınıflanır.
        this.consentResolve?.(classifyConsentReply(text), "soz");
        return;
      }
      if (this.phase !== "konusma") return;
      const during = inEchoWindow();
      const reason = dropReason(text, lastCharText(), during);
      this.sttLog.push({ t: this.timeline.now(), text, dropped: reason, duringPlayback: during });
      if (reason) {
        this.rejectBarge();
        this.o.ui.onPartial("");
        return;
      }
      this.confirmBarge();
      this.handleUserText(text);
    });
    stt.on("error", () => {
      this.o.ui.onNotice("Canlı ses tanıma bağlantısı koptu; görüşme kapatılıyor.");
      void this.say("Bağlantıda bir sorun oldu, kusura bakmayın. Görüşmeyi kapatıyorum.").then(() => this.hangup());
    });
    await stt.start(stream);
    this.stt = stt;
  }

  private clearBarge() {
    const b = this.pendingBarge;
    if (!b) return;
    if (b.hold !== null) window.clearTimeout(b.hold);
    if (b.verdict !== null) window.clearTimeout(b.verdict);
  }

  private rejectBarge() {
    if (!this.pendingBarge) return;
    this.clearBarge();
    this.pendingBarge = null;
    this.player.resume();
  }

  private confirmBarge() {
    const b = this.pendingBarge;
    if (!b) return;
    this.clearBarge();
    this.pendingBarge = null;
    this.timeline.push({ t: b.t, type: "user_speech_start" });
    this.timeline.push({ t: b.t, type: "barge_in", turn: b.turn });
    if (b.endT !== null) {
      this.timeline.push({ t: b.endT, type: "user_speech_end" });
      this.userDoneAt = b.endT;
    }
    const idx = this.dialogue.map((l) => l.speaker).lastIndexOf("character");
    if (idx >= 0 && this.player.isPlaying) {
      this.dialogue = this.dialogue.map((l, i) => (i === idx ? { ...l, interrupted: true } : l));
      this.o.ui.onDialogue(this.dialogue);
    }
    this.player.bargeIn();
  }

  private push(line: DialogueLine) {
    this.dialogue = [...this.dialogue, line];
    this.o.ui.onDialogue(this.dialogue);
  }

  /** Kullanıcı cümlesi. Karakter cevap vermeden kullanıcı devam ederse iki parça tek cümle olarak sorulur. */
  private handleUserText(text: string) {
    if (this.ended || !text.trim()) return;
    let line: DialogueLine = { speaker: "user", text: text.trim(), t: this.timeline.now() };
    if (this.inflight) {
      const prev = this.inflight.line;
      this.inflight.ctrl.abort();
      this.inflight = null;
      line = { ...prev, text: `${prev.text} ${line.text}` };
      this.dialogue = this.dialogue.filter((l) => l !== prev);
    }
    const ctrl = new AbortController();
    const userLine = line;
    this.inflight = { ctrl, line: userLine };
    this.push(userLine);
    this.o.ui.onPartial("");
    const s = this.o.scenario;
    this.queue = this.queue.then(async () => {
      if (ctrl.signal.aborted || this.ended) return;
      const history = this.dialogue.slice(0, Math.max(0, this.dialogue.indexOf(userLine)));
      try {
        const res = await fetch("/api/character", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            scenarioId: s.id, history, userText: userLine.text, prevMood: this.mood,
            direction: this.direction, elapsedSec: Math.round(this.timeline.now() / 1000),
          }),
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const turn = (await res.json()) as CharacterTurn;
        if (ctrl.signal.aborted) return;
        if (this.inflight?.ctrl === ctrl) this.inflight = null;
        await this.speakCharacter(turn);
        if (turn.end && !this.ended) {
          await new Promise((r) => window.setTimeout(r, HANGUP_GRACE_MS));
          this.hangup();
        }
      } catch {
        if (ctrl.signal.aborted) return;
        if (this.inflight?.ctrl === ctrl) this.inflight = null;
        this.o.ui.onNotice("Karakter cevap veremedi; arayan tekrar konuşunca yeniden denenecek.");
      }
    });
  }

  private async speakCharacter(turn: CharacterTurn) {
    if (this.ended) return;
    const turnNo = this.turns.length + 1;
    const t = this.timeline.now();
    this.turns.push({ turn: turnNo, mood: turn.mood, emotion: turn.emotion, t });
    this.mood = turn.mood;
    this.o.ui.onEmotion(turn.emotion, turn.mood);
    this.push({ speaker: "character", text: turn.text, t, emotion: turn.emotion, mood: turn.mood });
    this.requestDirection();
    let url: string | null = null;
    const tts = this.fetchTts(turn.text, turn.emotion, turn.intensity, this.o.scenario.id).then((u) => (url = u));
    await this.player.playTurn(turnNo, turn.emotion, null, tts);
    if (url) URL.revokeObjectURL(url);
  }

  /** Sistem sesi (aydınlatma, veda): diyaloga ve karneye girmez, karakterin değil varsayılan sesle okunur. */
  private async say(text: string) {
    if (this.ended) return;
    const url = await this.fetchTts(text, "sakin", 0.2, undefined);
    if (!url || this.ended) return;
    await this.player.playTurn(0, "sakin", null, url);
    URL.revokeObjectURL(url);
  }

  private async fetchTts(text: string, emotion: Emotion, intensity: number, scenarioId: string | undefined): Promise<string | null> {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, emotion, intensity, ...(scenarioId ? { scenarioId } : {}) }),
      });
      if (!res.ok) {
        this.o.ui.onNotice("Ses üretilemedi; bu cümle telefonda duyulmadı.");
        return null;
      }
      return streamingAudioUrl(res) ?? URL.createObjectURL(await res.blob());
    } catch {
      return null;
    }
  }

  /** Yönetmen ajanı: karakter konuşurken arka planda sıradaki tur için karar (gecikme eklemez). */
  private requestDirection() {
    const s = this.o.scenario;
    if (!hasDirector(s) || this.ended) return;
    this.directorCtrl?.abort();
    const ctrl = new AbortController();
    this.directorCtrl = ctrl;
    const history = this.dialogue.map(({ speaker, text, t, emotion }) => ({ speaker, text, t, emotion }));
    void fetch("/api/director", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ scenarioId: s.id, history, elapsedSec: Math.round(this.timeline.now() / 1000) }),
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ direction: Direction | null }>) : null))
      .then((b) => {
        if (!ctrl.signal.aborted && !this.ended && b?.direction) this.direction = b.direction;
      })
      .catch(() => undefined);
  }

  // ── Bitiş ───────────────────────────────────────────────────────────────

  /** Botun kendisi kapatır (veda, süre, hata). */
  private hangup() {
    if (this.ended) return;
    this.o.call.hangup();
    this.onCallEnded();
  }

  private onCallEnded() {
    if (this.ended) return;
    this.ended = true;
    this.inflight?.ctrl.abort();
    this.directorCtrl?.abort();
    this.clearBarge();
    this.player.bargeIn();
    this.endedResolve?.();
  }

  private async produceReport(): Promise<Omit<CallResult, "durationSec">> {
    this.setPhase("karne");
    const durationSec = Math.round(this.timeline.now() / 1000);
    const step = (s: FinishStep) => this.o.ui.onFinishStep?.(s, durationSec);
    step("durdu");
    await this.stt?.stop().catch(() => undefined);
    this.stt = null;
    const blob = this.recorder ? await this.recorder.stop() : null;
    this.recorder = null;
    if (!this.dialogue.some((l) => l.speaker === "user")) return { reportId: null, reason: "Arayan hiç konuşmadı; karne oluşturulmadı." };
    const s = this.o.scenario;
    let words: WhisperWord[] = [];
    let approximate = false;
    step("yazi");
    try {
      if (!blob || blob.size === 0) throw new Error("kayıt yok");
      const form = new FormData();
      form.append("file", blob, "telefon.webm");
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      if (!res.ok) throw new Error(String(res.status));
      words = ((await res.json()) as { words: WhisperWord[] }).words;
    } catch {
      approximate = true;
      words = approxWordsFromDialogue(this.dialogue, this.timeline.events);
    }
    const metrics = computeMetrics({
      mode: s.mode, inputMode: "voice", words, timeline: this.timeline.events,
      dialogue: this.dialogue, characterTurns: this.turns, approximate, context: s.context,
      counterpart: { name: this.o.characterName, honorific: s.counterpartId === "erkek" ? "Bey" : s.counterpartId === "kadin" ? "Hanım" : undefined },
    });
    step("degerlendirme");
    const evRes = await fetch("/api/evaluate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ scenarioId: s.id, dialogue: this.dialogue, metrics }),
    });
    if (!evRes.ok) return { reportId: null, reason: "Karne üretilemedi (değerlendirme hatası)." };
    const evaluation = (await evRes.json()) as Evaluation;
    const seal = evRes.headers.get("x-prova-karne-muhru") ?? "";
    step("kayit");
    const saveRes = await fetch("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scenarioId: s.id, inputMode: "voice", channel: "telefon", phoneConsent: this.consent,
        dialogue: this.dialogue, words, timeline: this.timeline.events, metrics, evaluation, seal,
        sttLog: this.sttLog.slice(-500), turnLatencyMs: this.turnLatencyMs,
      }),
    });
    if (!saveRes.ok) return { reportId: null, reason: "Karne kaydedilemedi." };
    return { reportId: ((await saveRes.json()) as { id: string }).id };
  }

  private cleanup() {
    if (this.limitTimer !== null) window.clearTimeout(this.limitTimer);
    this.limitTimer = null;
    void this.stt?.stop().catch(() => undefined);
    this.stt = null;
    void this.recorder?.stop().catch(() => undefined);
    this.recorder = null;
    this.player.dispose();
    this.o.audio.detachRemote();
    this.callerStream?.getTracks().forEach((t) => t.stop());
    this.callerStream = null;
  }
}
