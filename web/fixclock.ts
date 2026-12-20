/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The arithmetic of the M752N `GNSS / NTP COMPARE` (compare.ts), with no page and no network in it. The satellites: GNSS
 * (Global Navigation Satellite System); the network: NTP (Network Time Protocol).
 *
 * One idea runs through it: every clock is held as "its UTC (Coordinated Universal Time) less this page's steady clock" (performance.now()), in
 * milliseconds.
 * Two clocks are then compared by one subtraction, and a step of the phone's own wall clock moves neither of them.
 *
 *   FixTimer   the time of the phone's satellite fixes (GeolocationPosition.timestamp).
 *              A receiver measures on a whole tenth of satellite time, so the stamps of real GNSS fixes land on the
 *              tenth again and again; stamps made by the phone's own clock do not. A run of RUN_TO_LOCK fixes on the
 *              tenth is taken as satellite time. The browser never says so: it is read from the stamps.
 *              A fix arrives some time after it was measured. The quickest arrival in the last minute is the best
 *              guess of the true time; the DELAY setting adds back what is left (as the cable delay of a receiver).
 *   WebClock   the network reference over HTTPS (HyperText Transfer Protocol Secure): a request, the server's time in the reply, and the trip. The
 *              exchange with the shortest trip of the last few is kept, as an NTP client keeps its best sample; it is
 *              good to half its trip.
 */

/** A satellite fix as the page gets it: its stamp (UTC milliseconds), when it came (steady milliseconds) and how good the place was
 *  (metres). */
export interface Fix { utc: number; came: number; metres: number }

/** off · wait: nothing yet · network: a place from Wi-Fi or cells · phone: stamped by the phone's clock · lock · hold */
export type FixState = 'off' | 'wait' | 'network' | 'phone' | 'lock' | 'hold';

/** fixes on the tenth in a row before the stamps count as satellite time */
export const RUN_TO_LOCK = 5;
/** a place worse than this did not come from satellites, metres */
export const SAT_METRES = 60;
/** how far a stamp may sit from the tenth and still be on it (a stamp passes through a float), milliseconds */
const TENTH_SLACK = 2;
/** the fixes that the estimate is made from, milliseconds */
const KEEP_MILLISECONDS = 60_000;
/** no fix for this long: HOLD; for this long: gone, wait again */
const HOLD_AFTER = 8_000, GONE_AFTER = 300_000;

const onTenth = (utc: number): boolean => {
  const remainder = ((utc % 100) + 100) % 100;
  return remainder <= TENTH_SLACK || remainder >= 100 - TENTH_SLACK;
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
  feed(fix: Fix): void {
    if (!this.running || (this.newest && fix.utc <= this.newest.utc)) return; // a repeat, or out of order
    this.newest = fix;
    const usable = onTenth(fix.utc) && fix.metres <= SAT_METRES;
    if (!usable) { this.inARow = 0; this.kept = []; return; }
    this.inARow++;
    this.kept = [...this.kept.filter((keptFix) => fix.came - keptFix.came <= KEEP_MILLISECONDS), fix];
  }

  /** What the receiver is doing at steady time `now`. */
  status(now: number): FixState {
    if (!this.running) return 'off';
    const newest = this.newest;
    if (!newest || now - newest.came > GONE_AFTER) return 'wait';
    if (this.inARow >= RUN_TO_LOCK) return now - newest.came > HOLD_AFTER ? 'hold' : 'lock';
    if (newest.metres > SAT_METRES) return 'network';
    return onTenth(newest.utc) ? 'wait' : 'phone';
  }

  /** Satellite UTC less the steady clock, milliseconds, with `delayMilliseconds` added back; null unless locked or holding. */
  utcMinusSteady(now: number, delayMilliseconds = 0): number | null {
    const state = this.status(now);
    if ((state !== 'lock' && state !== 'hold') || !this.kept.length) return null;
    let best = -Infinity;
    for (const keptFix of this.kept) best = Math.max(best, keptFix.utc - keptFix.came);
    return best + delayMilliseconds;
  }

  /** How unevenly the fixes come: the median arrival less the quickest, milliseconds; null with fewer than two. */
  spread(): number | null {
    if (this.kept.length < 2) return null;
    const lag = this.kept.map((keptFix) => keptFix.utc - keptFix.came).sort((first, second) => second - first);
    return lag[0]! - lag[lag.length >> 1]!;
  }
}

/** One question to a web time server: sent and answered (steady milliseconds) and the time it said (UTC milliseconds). */
export interface Ask { out: number; back: number; said: number }

/** The network reference: the best of the last few exchanges with a web time server. */
export class WebClock {
  private asks: Ask[] = [];
  /** How many exchanges it keeps. */
  static readonly KEEP = 8;
  /** Forgets every exchange. Why: the phone slept or its clock was set. */
  forget(): void { this.asks = []; }
  /** Takes one exchange. A reply before its question, or no time in it, is dropped. */
  take(ask: Ask): void {
    if (!(ask.back >= ask.out) || !Number.isFinite(ask.said)) return;
    this.asks.push(ask);
    if (this.asks.length > WebClock.KEEP) this.asks.shift();
  }
  private shortest(): Ask | null {
    let best: Ask | null = null;
    for (const ask of this.asks) if (!best || ask.back - ask.out < best.back - best.out) best = ask;
    return best;
  }
  /** Network UTC less the steady clock, milliseconds (the reply taken as said at the middle of the trip); null before a reply. */
  utcMinusSteady(): number | null { const best = this.shortest(); return best ? best.said - (best.out + best.back) / 2 : null; }
  /** The most that it can be wrong by: half the shortest trip, milliseconds. */
  halfTrip(): number | null { const best = this.shortest(); return best ? (best.back - best.out) / 2 : null; }
}

/** A difference for a 20-letter line: `+123 ms`, `-4 ms`, `+12.3 s`, `---`. */
export function signedMilliseconds(milliseconds: number | null): string {
  if (milliseconds === null || !Number.isFinite(milliseconds)) return '---';
  const rounded = Math.round(milliseconds), magnitude = Math.abs(rounded), sign = rounded < 0 ? '-' : '+';
  return magnitude >= 10_000 ? `${sign}${(magnitude / 1000).toFixed(1)} s` : `${sign}${magnitude} ms`;
}
