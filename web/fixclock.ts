/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The arithmetic of the M752N GNSS / NTP COMPARE (compare.ts), with no page and no network in it.
 *
 * One idea runs through it: every clock is held as "its UTC less this page's steady clock" (performance.now()), in ms.
 * Two clocks are then compared by one subtraction, and a step of the phone's own wall clock moves neither of them.
 *
 *   FixTimer   the time of the phone's satellite fixes (GeolocationPosition.timestamp).
 *              A receiver measures on a whole tenth of satellite time, so the stamps of real GNSS fixes land on the
 *              tenth again and again; stamps made by the phone's own clock do not. A run of RUN_TO_LOCK fixes on the
 *              tenth is taken as satellite time. The browser never says so: it is read from the stamps.
 *              A fix arrives some time after it was measured. The quickest arrival in the last minute is the best
 *              guess of the true time; the DELAY setting adds back what is left (as the cable delay of a receiver).
 *   WebClock   the network reference over HTTPS: a request, the server's time in the reply, and the trip. The
 *              exchange with the shortest trip of the last few is kept, as an NTP client keeps its best sample; it is
 *              good to half its trip.
 */

/** A satellite fix as the page gets it: its stamp (UTC ms), when it came (steady ms) and how good the place was (m). */
export interface Fix { utc: number; came: number; metres: number }

/** off · wait: nothing yet · network: a place from Wi-Fi or cells · phone: stamped by the phone's clock · lock · hold */
export type FixState = 'off' | 'wait' | 'network' | 'phone' | 'lock' | 'hold';

/** fixes on the tenth in a row before the stamps count as satellite time */
export const RUN_TO_LOCK = 5;
/** a place worse than this did not come from satellites, m */
export const SAT_METRES = 60;
/** how far a stamp may sit from the tenth and still be on it (a stamp passes through a float), ms */
const TENTH_SLACK = 2;
/** the fixes that the estimate is made from, ms */
const KEEP_MS = 60_000;
/** no fix for this long: HOLD; for this long: gone, wait again */
const HOLD_AFTER = 8_000, GONE_AFTER = 300_000;

const onTenth = (utc: number): boolean => {
  const r = ((utc % 100) + 100) % 100;
  return r <= TENTH_SLACK || r >= 100 - TENTH_SLACK;
};

/** The phone's satellite time, from its fixes. */
export class FixTimer {
  private kept: Fix[] = [];
  private inARow = 0;
  private running = false;
  /** the newest fix, whatever it was */
  newest: Fix | null = null;

  /** Starts with a clean slate. Why: the receiver was just switched on. */
  begin(): void { this.forget(); this.running = true; }
  /** Stops and forgets. Why: the receiver was switched off. */
  end(): void { this.forget(); this.running = false; }
  /** Forgets every fix. Why: the steady clock stops while a phone sleeps, so a fix from before is no longer comparable. */
  forget(): void { this.kept = []; this.inARow = 0; this.newest = null; }

  /** Takes one fix. Why: the page calls it for each position the browser gives. */
  feed(f: Fix): void {
    if (!this.running || (this.newest && f.utc <= this.newest.utc)) return; // a repeat, or out of order
    this.newest = f;
    const usable = onTenth(f.utc) && f.metres <= SAT_METRES;
    if (!usable) { this.inARow = 0; this.kept = []; return; }
    this.inARow++;
    this.kept = [...this.kept.filter((k) => f.came - k.came <= KEEP_MS), f];
  }

  /** What the receiver is doing at steady time `now`. */
  status(now: number): FixState {
    if (!this.running) return 'off';
    const n = this.newest;
    if (!n || now - n.came > GONE_AFTER) return 'wait';
    if (this.inARow >= RUN_TO_LOCK) return now - n.came > HOLD_AFTER ? 'hold' : 'lock';
    if (n.metres > SAT_METRES) return 'network';
    return onTenth(n.utc) ? 'wait' : 'phone';
  }

  /** Satellite UTC less the steady clock, ms, with `delayMs` added back; null unless locked or holding. */
  utcMinusSteady(now: number, delayMs = 0): number | null {
    const s = this.status(now);
    if ((s !== 'lock' && s !== 'hold') || !this.kept.length) return null;
    let best = -Infinity;
    for (const k of this.kept) best = Math.max(best, k.utc - k.came);
    return best + delayMs;
  }

  /** How unevenly the fixes come: the median arrival less the quickest, ms; null with fewer than two. */
  spread(): number | null {
    if (this.kept.length < 2) return null;
    const lag = this.kept.map((k) => k.utc - k.came).sort((a, b) => b - a);
    return lag[0]! - lag[lag.length >> 1]!;
  }
}

/** One question to a web time server: sent and answered (steady ms) and the time it said (UTC ms). */
export interface Ask { out: number; back: number; said: number }

/** The network reference: the best of the last few exchanges with a web time server. */
export class WebClock {
  private asks: Ask[] = [];
  /** How many exchanges it keeps. */
  static readonly KEEP = 8;
  /** Forgets every exchange. Why: the phone slept or its clock was set. */
  forget(): void { this.asks = []; }
  /** Takes one exchange. A reply before its question, or no time in it, is dropped. */
  take(a: Ask): void {
    if (!(a.back >= a.out) || !Number.isFinite(a.said)) return;
    this.asks.push(a);
    if (this.asks.length > WebClock.KEEP) this.asks.shift();
  }
  private shortest(): Ask | null {
    let b: Ask | null = null;
    for (const a of this.asks) if (!b || a.back - a.out < b.back - b.out) b = a;
    return b;
  }
  /** Network UTC less the steady clock, ms (the reply taken as said at the middle of the trip); null before a reply. */
  utcMinusSteady(): number | null { const b = this.shortest(); return b ? b.said - (b.out + b.back) / 2 : null; }
  /** The most that it can be wrong by: half the shortest trip, ms. */
  halfTrip(): number | null { const b = this.shortest(); return b ? (b.back - b.out) / 2 : null; }
}

/** A difference for a 20-letter line: "+123 ms", "-4 ms", "+12.3 s", "---". */
export function signedMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '---';
  const r = Math.round(ms), mag = Math.abs(r), sign = r < 0 ? '-' : '+';
  return mag >= 10_000 ? `${sign}${(mag / 1000).toFixed(1)} s` : `${sign}${mag} ms`;
}
