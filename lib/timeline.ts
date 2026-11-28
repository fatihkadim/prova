import type { TimelineEvent } from "@/lib/types";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type TimelineEventInput = DistributiveOmit<TimelineEvent, "t">;

/** Tarayıcıdaki oturum zaman çizelgesi. t0 = kayıt başlangıcı; bütün olaylar ms. */
export class SessionTimeline {
  private t0: number;
  readonly events: TimelineEvent[] = [];

  constructor(private readonly clock: () => number = () => performance.now()) {
    this.t0 = clock();
  }

  /** Kayıt gerçekten başladığında t0'ı sıfırlar. */
  reset() {
    this.t0 = this.clock();
    this.events.length = 0;
  }

  now(): number {
    return Math.round(this.clock() - this.t0);
  }

  push(ev: TimelineEvent) {
    this.events.push(ev);
  }

  /** Olayı şimdiki zamanla ekler. */
  mark(ev: TimelineEventInput): TimelineEvent {
    const full = { ...ev, t: this.now() } as TimelineEvent;
    this.events.push(full);
    return full;
  }
}
