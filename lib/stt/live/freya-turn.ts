// Freya WS tur birleştirme (saf, test edilebilir) — proje.md 3.1.
// Tur metni = turdaki `final`'ler + son `partial`, VAD speech_end'den FREYA_TURN_SETTLE_MS sonra.
// `final` tamponu yeni tur başlarken sıfırlanır.

export type FreyaServerMessage =
  | { type: "partial"; text: string }
  | { type: "final"; text: string }
  | { type: "result"; text: string; word_confidences?: number[]; language?: string }
  | { type: "error"; message: string };

export function parseFreyaMessage(data: string): FreyaServerMessage | null {
  try {
    const m = JSON.parse(data) as { type?: string };
    if (m.type === "partial" || m.type === "final" || m.type === "result" || m.type === "error") return m as FreyaServerMessage;
    return null;
  } catch {
    return null;
  }
}

/** "durumu" + "durumu kötüleşti" gibi örtüşmeleri birleştirir (LocalAgreement tekrarına karşı). */
export function appendWithOverlap(base: string, addition: string): string {
  const a = base.trim();
  const b = addition.trim();
  if (!a) return b;
  if (!b) return a;
  const aw = a.split(/\s+/);
  const bw = b.split(/\s+/);
  for (let k = Math.min(aw.length, bw.length); k > 0; k--) {
    const tail = aw.slice(-k).join(" ").toLocaleLowerCase("tr-TR");
    const head = bw.slice(0, k).join(" ").toLocaleLowerCase("tr-TR");
    if (tail === head) return [...aw, ...bw.slice(k)].join(" ");
  }
  return `${a} ${b}`;
}

export class FreyaTurnAssembler {
  private finals = "";
  private partial = "";
  private settleTimer: ReturnType<typeof setTimeout> | null = null;
  private inTurn = false;

  constructor(
    private readonly settleMs: number,
    private readonly onTurn: (text: string) => void,
    private readonly timers: { set: typeof setTimeout; clear: typeof clearTimeout } = { set: setTimeout, clear: clearTimeout },
  ) {}

  /** VAD speech_start: yeni tur. Bekleyen tur varsa önce o kapatılır. */
  speechStart() {
    if (this.settleTimer) this.flush();
    this.finals = "";
    this.partial = "";
    this.inTurn = true;
  }

  message(m: FreyaServerMessage) {
    if (m.type === "final") {
      this.finals = appendWithOverlap(this.finals, m.text);
      // partial'ın kesinleşen kısmı final olarak geldi
      this.partial = "";
    } else if (m.type === "partial") {
      this.partial = m.text;
    }
  }

  /** VAD speech_end: settleMs bekle, sonra turu kapat. */
  speechEnd() {
    if (!this.inTurn) return;
    if (this.settleTimer) this.timers.clear(this.settleTimer);
    this.settleTimer = this.timers.set(() => this.flush(), this.settleMs);
  }

  /** Şu anki tur metni (final + partial). */
  current(): string {
    return appendWithOverlap(this.finals, this.partial);
  }

  private flush() {
    if (this.settleTimer) this.timers.clear(this.settleTimer);
    this.settleTimer = null;
    const text = this.current().trim();
    this.inTurn = false;
    this.finals = "";
    this.partial = "";
    if (text) this.onTurn(text);
  }
}
