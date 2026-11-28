// Santral hattı: tarayıcı, WebRTC açık dahili olarak (ör. 1099) santrale WSS üzerinden kaydolur;
// gelen çağrıyı açar ya da ("Beni ara") santralin giden çağrı kuralıyla bir telefon numarasını kendisi arar.
// Aynı anda tek görüşme: ikinci çağrı "meşgul" (486) ile reddedilir.
import type { EndEvent, IncomingDTMFEvent, OutgoingDTMFEvent, RTCSession } from "jssip/lib/RTCSession";
import type { RTCSessionEvent, UA, UnRegisteredEvent } from "jssip/lib/UA";
import { maskCaller } from "./consent";

export interface PhoneConfig {
  wssUrl: string;
  uri: string;
  username: string;
  password: string;
  extension: string;
  iceServers: RTCIceServer[];
  /** Dış arama öneki (santralin Giden Çağrı kuralı), ör. "0" → 05321234567. */
  dialPrefix: string;
}

export type LineState = "baglaniyor" | "hazir" | "kopuk" | "hata";

export interface IncomingCall {
  /** Ekranda gösterilecek maskeli arayan ("•••• 47" ya da "Dahili 1098"). Numaranın tamamı hiçbir yere yazılmaz. */
  caller: string;
  answer(outgoing: MediaStream): Promise<MediaStream>;
  hangup(): void;
  onEnded(cb: (reason: string) => void): void;
  onDtmf(cb: (tone: string) => void): void;
}

export interface LineHooks {
  onState(state: LineState, detail?: string): void;
  /** Hat boştayken gelen çağrı. Çağıran answer() ile açar. */
  onIncoming(call: IncomingCall): void;
}

/** Uzak sesin gelmesini bekler (track olayı ya da hazır alıcılar). */
function remoteStreamOf(pc: RTCPeerConnection, timeoutMs = 8000): Promise<MediaStream> {
  return new Promise((resolve, reject) => {
    const fromReceivers = () => {
      const tracks = pc.getReceivers().map((r) => r.track).filter((t): t is MediaStreamTrack => !!t && t.kind === "audio");
      return tracks.length ? new MediaStream(tracks) : null;
    };
    const ready = fromReceivers();
    if (ready) return resolve(ready);
    const timer = setTimeout(() => {
      const late = fromReceivers();
      if (late) resolve(late);
      else reject(new Error("Arayanın sesi gelmedi"));
    }, timeoutMs);
    pc.addEventListener("track", (ev) => {
      clearTimeout(timer);
      resolve(ev.streams[0] ?? new MediaStream([ev.track]));
    }, { once: true });
  });
}

/** Giden çağrı hata nedenleri (JsSIP cause) → ekranda Türkçe. */
const DIAL_FAIL: Record<string, string> = {
  Busy: "Numara meşgul",
  Rejected: "Arama reddedildi",
  "No Answer": "Telefon açılmadı",
  Unavailable: "Numaraya ulaşılamıyor",
  "Not Found": "Numara bulunamadı (santral bu numarayı aramıyor)",
  "Authentication Error": "Santral dış aramaya izin vermedi (dahilinin arama izni \"Hepsi\" olmalı)",
  "Request Timeout": "Santral cevap vermedi",
  Canceled: "Arama iptal edildi",
};

export class PhoneLine {
  private ua: UA | null = null;
  private active: RTCSession | null = null;
  private cfg: PhoneConfig | null = null;

  constructor(private readonly hooks: LineHooks) {}

  get busy() {
    return this.active !== null;
  }

  async start(cfg: PhoneConfig) {
    this.cfg = cfg;
    const JsSIP = await import("jssip"); // yalnızca tarayıcıda, bot sayfası açılınca yüklenir
    JsSIP.debug.disable(); // SIP mesajları (şifre özetleri, numaralar) konsola yazılmasın
    const socket = new JsSIP.WebSocketInterface(cfg.wssUrl);
    const ua = new JsSIP.UA({
      sockets: [socket],
      uri: cfg.uri,
      authorization_user: cfg.username,
      password: cfg.password,
      display_name: "Prova Bot",
      register: true,
      register_expires: 300,
      session_timers: false,
      user_agent: "Prova Telefon Botu",
      connection_recovery_min_interval: 2,
      connection_recovery_max_interval: 30,
    });
    this.ua = ua;
    this.hooks.onState("baglaniyor");
    ua.on("registered", () => this.hooks.onState("hazir"));
    ua.on("unregistered", () => this.hooks.onState("kopuk"));
    ua.on("disconnected", () => this.hooks.onState("kopuk", "Santrale ulaşılamıyor, yeniden deneniyor… Bu sürerse bağlı olduğunuz ağ (okul, şirket ya da etkinlik Wi-Fi'si) santrali (cls.ncvav.com:4443) engelliyor olabilir: telefonunuzdan internet paylaşımı (hotspot) açıp bilgisayarı ona bağlayın."));
    ua.on("registrationFailed", (e: UnRegisteredEvent) => this.hooks.onState("hata", `Kayıt başarısız: ${e.cause ?? "bilinmeyen neden"}`));
    ua.on("newRTCSession", (e: RTCSessionEvent) => {
      if (e.originator !== "remote") return;
      const session = e.session;
      if (this.active) {
        session.terminate({ status_code: 486, reason_phrase: "Busy Here" });
        return;
      }
      this.active = session;
      const events = this.track(session);
      const call: IncomingCall = {
        caller: maskCaller(session.remote_identity?.uri?.user),
        answer: async (outgoing) => {
          session.answer({
            mediaStream: outgoing,
            pcConfig: { iceServers: cfg.iceServers },
            rtcAnswerConstraints: { offerToReceiveAudio: true, offerToReceiveVideo: false },
          });
          return remoteStreamOf(session.connection as unknown as RTCPeerConnection);
        },
        hangup: () => {
          if (!session.isEnded()) session.terminate();
        },
        ...events,
      };
      this.hooks.onIncoming(call);
    });
    ua.start();
  }

  /** Oturumun bitiş ve tuşlama olaylarını toplar; bitince hat boşalır. */
  private track(session: RTCSession) {
    const endedCbs: ((reason: string) => void)[] = [];
    const dtmfCbs: ((tone: string) => void)[] = [];
    const done = (reason: string) => {
      if (this.active === session) this.active = null;
      endedCbs.forEach((cb) => cb(reason));
    };
    session.on("ended", (ev: EndEvent) => done(ev.cause ?? "bitti"));
    session.on("failed", (ev: EndEvent) => done(ev.cause ?? "başarısız"));
    session.on("newDTMF", (ev: IncomingDTMFEvent | OutgoingDTMFEvent) => {
      if (ev.originator === "remote") dtmfCbs.forEach((cb) => cb(String(ev.dtmf.tone)));
    });
    return {
      onEnded: (cb: (reason: string) => void) => void endedCbs.push(cb),
      onDtmf: (cb: (tone: string) => void) => void dtmfCbs.push(cb),
    };
  }

  /**
   * "Beni ara": bot numarayı santralin giden çağrı kuralıyla kendisi arar (REST API gerekmez).
   * Dönen nesne gelen çağrıyla aynı biçimde kullanılır: answer() aramayı başlatır, karşı taraf açınca sesini döner;
   * açılmazsa nedeniyle hata verir. national: 10 haneli ulusal numara (5321234567); yalnızca santrale gider.
   */
  dial(national: string, label: string): IncomingCall {
    const ua = this.ua;
    const cfg = this.cfg;
    if (!ua || !cfg) throw new Error("Bot santrale bağlı değil");
    if (this.active) throw new Error("Hat meşgul");
    const domain = cfg.uri.split("@")[1] ?? "";
    const endedCbs: ((reason: string) => void)[] = [];
    const dtmfCbs: ((tone: string) => void)[] = [];
    let session: RTCSession | null = null;
    return {
      caller: label,
      answer: (outgoing) => new Promise<MediaStream>((resolve, reject) => {
        const s = ua.call(`sip:${cfg.dialPrefix}${national}@${domain}`, {
          mediaStream: outgoing,
          pcConfig: { iceServers: cfg.iceServers },
          rtcOfferConstraints: { offerToReceiveAudio: true, offerToReceiveVideo: false },
        });
        session = s;
        this.active = s;
        const events = this.track(s);
        events.onEnded((r) => endedCbs.forEach((cb) => cb(r)));
        events.onDtmf((t) => dtmfCbs.forEach((cb) => cb(t)));
        s.on("failed", (ev: EndEvent) => reject(new Error(DIAL_FAIL[ev.cause] ?? `Arama kurulamadı (${ev.cause ?? "bilinmeyen"})`)));
        s.on("confirmed", () => {
          remoteStreamOf(s.connection as unknown as RTCPeerConnection).then(resolve, reject);
        });
      }),
      hangup: () => {
        if (session && !session.isEnded()) session.terminate();
      },
      onEnded: (cb) => void endedCbs.push(cb),
      onDtmf: (cb) => void dtmfCbs.push(cb),
    };
  }

  stop() {
    if (this.active && !this.active.isEnded()) this.active.terminate();
    this.active = null;
    this.ua?.stop();
    this.ua = null;
  }
}
