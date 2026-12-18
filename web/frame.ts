/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * M752F TIME CODE FRAME, ten modules wide: a front panel over a row of twenty half-width cards.
 *
 *   front panel   the display (four lines: the reference, NTP, the date, UTC; or the picked generator), the keys
 *                 (F1 home page, F2 the picked generator's page, ESC home and nothing picked; the diamond: ◀ ▶ walk
 *                 TCG 1 … 8, ▲ ▼ its rate, OK its RUN) and four lamps:
 *                   REF TIME      the Tap's clock follows the NRC over NTP
 *                   TIME SERVICE  a generator runs
 *                   NETWORK       the Tap answers
 *                   ALARM         no Tap, or the clock does not follow the NRC
 *   PTP-RX 1-4    the first four PTP clocks the Tap hears (GET /api/aoip/multicast .ptp.clocks), kept in name order
 *                 so a card never jumps; one that stops being heard says GONE
 *   NTP 1, NTP 2  the NRC servers time.nrc.ca and time.chu.nrc.ca, as the Tap's own NTP query finds them
 *                 (GET /api/ntp .probes); PRIMARY on the one the clock follows (.nrc_servers[].primary)
 *   CHANGEOVER    which NRC server leads; neither: ALARM, and FIX opens the Tap's own commands that make the clock
 *                 follow the NRC (.fix)
 *   WATCH         two LTC readers (the Tap's TC-R receivers 1 and 2, picked from the same list as TIMING ▸ LTC), their
 *                 timecodes and B − A
 *   TCG 1-8       each one of the Tap's LTC generators (GET /api/ltc .rates[].gens[]): ▲ ▼ its rate, ◀ ▶ its
 *                 reference (UTC, COMPUTER, OFFSET), RUN in the middle; SPK plays its LTC on this browser's speaker
 *                 after a loud warning (LTC.WBSps.ca ltc-speaker.ts). Two cards on the same rate and reference are the
 *                 same generator.
 */

import { ltc, label, RATES, REFS, compareText, readerOf, type Rate, type Ref } from '../../LTC.WBSps.ca/web/ltc';
import { pick } from '../../LTC.WBSps.ca/web/TCR';
import { speaker } from '../../LTC.WBSps.ca/web/ltc-speaker';
import { tapBase } from '../../src/core/tap-base';
import type { ApiTarget } from '../../src/app/api-hover';
import { esc, two, lampHtml, lampCell, dotLine, themeInk, Screens } from './look';

/** One generator card: its rate key and its reference. */
interface Gen { rate: string; ref: Ref }
/** One NRC server's answer to the Tap's query. */
interface Probe { state?: string; offset?: string; delay?: string; stratum?: string; address?: string; t?: number }
/** What the faces read of GET /api/ntp. */
interface NtpReply {
  synchronized?: boolean; nrc_primary?: boolean;
  nrc_servers?: { name: string; primary?: boolean }[];
  probes?: Record<string, Probe>;
  status?: { offset?: string };
  fix?: { title: string; why: string; options?: { label: string; note?: string; command: string }[] } | null;
}
/** One PTP clock as the Tap reports it (the parts the cards show). */
interface PtpClock {
  clock_identity?: string; domain?: number; clock_class?: number; is_grandmaster?: boolean; online?: boolean;
  interface?: string; network?: string; version?: number; ptp_offset?: { ptp_minus_ntp_ns?: number };
}

const STORE = 'xtm.timeframe';
/** The NRC's two servers, NTP 1 and NTP 2. */
const NRC = ['time.nrc.ca', 'time.chu.nrc.ca'] as const;
const REF_WORD: Record<Ref, string> = { utc: 'UTC', computer: 'COMP', offset: 'OFFS', tai: 'TAI' };
const MONTH = 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC';
/** The speaker's number for TCG n is SPK_BASE + n (the other faces use 1-8, 101-110 and 300). */
export const SPK_BASE = 500;
/** The speaker's number for the pulses: PPS_BASE + 1 (1PPS) or + 10 (10PPS); armed, they are 100 + 1 or 100 + 10. */
const PPS_BASE = 600;
/** How long a SPK press stays armed, ms. */
const ARM_MS = 6000;
/** The screen of the front panel: four lines of this many letters. */
const LCD_COLS = 20;

/** The cards under the panel, left to right, in half modules: 4 + 2 + 1 + 2 + 3 + 8 = 20 halves = ten modules. */
type Card = { kind: 'ptp'; i: number } | { kind: 'ntp'; i: number } | { kind: 'chg' } | { kind: 'watch' } | { kind: 'tcg'; n: number };
const CARDS: Card[] = [
  { kind: 'ptp', i: 0 }, { kind: 'ptp', i: 1 }, { kind: 'ptp', i: 2 }, { kind: 'ptp', i: 3 },
  { kind: 'ntp', i: 0 }, { kind: 'chg' }, { kind: 'ntp', i: 1 }, { kind: 'watch' },
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n): Card => ({ kind: 'tcg', n })),
];
const HALVES: Record<Card['kind'], number> = { ptp: 1, ntp: 2, chg: 1, watch: 3, tcg: 1 };

const rateOf = (g: Gen): Rate => RATES.find((r) => r.key === g.rate) ?? RATES[0];
/** TC100 UTC is the house timecode: the Tap runs it always (LTC.WBSps.ca). */
const isHouse = (g: Gen): boolean => g.rate === '100' && g.ref === 'utc';
/** The generator runs: the Tap answers, and it is the house timecode or its RUN is on. */
const runs = (g: Gen): boolean => ltc.online && (isHouse(g) || ltc.active(g.rate, g.ref));
/** Seconds after midnight now, `shift` seconds from UTC. */
const dayNow = (shift: number): number => (((Date.now() / 1000 + shift) % 86400) + 86400) % 86400;

/** "+0.151ms" / "-592us" → "+0.151" (ms, three places), or "-". */
function msFrom(v: unknown): string {
  const m = /^\s*([+\-−]?)\s*([\d.]+)\s*(ns|us|µs|ms|s)?\s*$/.exec(String(v ?? ''));
  if (!m) return '-';
  const scale: Record<string, number> = { ns: 1e-6, us: 1e-3, 'µs': 1e-3, ms: 1, s: 1000 };
  const n = Number(m[2]) * scale[m[3] ?? 'ms']!;
  return `${m[1] === '-' || m[1] === '−' ? '-' : '+'}${n.toFixed(3)}`;
}
/** ns → µs for a six-letter line: "+12.3", "-4521". */
function usFrom(ns: unknown): string {
  if (typeof ns !== 'number' || !Number.isFinite(ns)) return '-';
  const us = Math.min(99999, Math.abs(ns) / 1000);
  return `${ns < 0 ? '-' : '+'}${us < 100 ? us.toFixed(1) : us.toFixed(0)}`;
}
const ptpName = (c: PtpClock) => `${c.interface ?? ''}|${c.network ?? ''}|${c.domain ?? ''}|${c.clock_identity ?? ''}`;

function loadGens(): { gens: Gen[]; picked: number } {
  const first = (): Gen[] => [...RATES.map((r): Gen => ({ rate: r.key, ref: 'utc' })), { rate: '25', ref: 'computer' }];
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || '{}');
    const gens = first().map((d, i) => {
      const g = s.gens?.[i];
      return g && RATES.some((r) => r.key === g.rate) && REFS.includes(g.ref) ? { rate: String(g.rate), ref: g.ref as Ref } : d;
    });
    const picked = Number(s.picked);
    return { gens, picked: picked >= 1 && picked <= 8 ? picked : 0 };
  } catch { return { gens: first(), picked: 0 }; }
}

/** The M752F: its state, its HTML and its paint. index.ts puts it in the bucket and calls `changed` to draw again. */
export class FrameFace {
  private gens: Gen[];
  /** the picked TCG (1 … 8), 0: none */
  private picked: number;
  private page: 'home' | 'gen' | 'warn' = 'home';
  /** the SPK armed (a TCG number), and when */
  private armed = 0;
  private armedAt = 0;
  private ntp: NtpReply | null = null;
  /** every PTP clock heard while the bucket showed, by name; `gone` once a reply leaves it out */
  private heard = new Map<string, PtpClock & { gone?: boolean }>();
  private ptpAnswered = false;
  private fixBox: HTMLElement | null = null;
  private screens = new Screens();
  /** Called when the face must be drawn again. */
  changed: () => void = () => {};

  constructor() { ({ gens: this.gens, picked: this.picked } = loadGens()); }

  private save(): void {
    try { localStorage.setItem(STORE, JSON.stringify({ gens: this.gens, picked: this.picked })); } catch { /* private mode */ }
  }

  // ───── the Tap ─────

  async readNtp(): Promise<void> {
    let next: NtpReply | null = null;
    try { const r = await fetch(`${tapBase()}/api/ntp`, { cache: 'no-store' }); next = r.ok ? await r.json() : null; } catch { next = null; }
    this.ntp = next;
    this.changed();
  }

  async readPtp(): Promise<void> {
    const before = this.ptpShape();
    let list: PtpClock[] | null = null;
    try { const r = await fetch(`${tapBase()}/api/aoip/multicast`, { cache: 'no-store' }); list = r.ok ? ((await r.json())?.ptp?.clocks ?? []) : null; } catch { list = null; }
    this.ptpAnswered = list !== null;
    const now = new Set<string>();
    for (const c of list ?? []) { const k = ptpName(c); now.add(k); this.heard.set(k, { ...c }); }
    for (const [k, c] of this.heard) if (!now.has(k)) c.gone = true;
    if (this.ptpShape() !== before) this.changed();
  }

  private ptpShape(): string {
    return JSON.stringify([this.ptpAnswered, this.ptpList().map((c) => [ptpName(c), !!c.gone, !!c.is_grandmaster, c.online])]);
  }
  /** The clocks heard, in name order (a card never jumps). */
  private ptpList(): (PtpClock & { gone?: boolean })[] {
    return [...this.heard.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map((e) => e[1]);
  }

  private server(i: number): { name: string; probe: Probe | undefined; primary: boolean } {
    const name = NRC[i]!;
    return { name, probe: this.ntp?.probes?.[name], primary: !!this.ntp?.nrc_servers?.find((s) => s.name === name)?.primary };
  }

  // ───── the HTML ─────

  html(): string {
    return `<section class="wbs-mod tf-mod tf-frame" data-rack-units="10" style="--rack-units:10" aria-label="M752F time code frame">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752F</span></div>
      ${this.panel()}
      <div class="tf-cards">${CARDS.map((c) => this.card(c)).join('')}</div>
      <div class="wbs-mod-does">Time Code Frame · LTC · NTP · PTP</div>
    </section>`;
  }

  private panel(): string {
    const on = ltc.online, sync = !!ltc.state?.ntp.synchronized, nrc = !!this.ntp?.nrc_primary;
    const key = (k: string, face: string, does: string, cls = '') =>
      `<button type="button" class="tf-key${cls}" data-tf-front="${k}" title="${esc(`${face}: ${does}`)}" aria-label="${esc(`${face}: ${does}`)}">${face}</button>`;
    return `<div class="tf-panel">
      <div class="tf-plate"><b>TIME CODE FRAME</b><small>LTC · NTP · PTP</small></div>
      <div class="tf-glass tf-lcd" aria-live="off">${[0, 1, 2, 3].map((i) => dotLine(`data-tf-lcd="${i}"`, LCD_COLS)).join('')}</div>
      <div class="tf-pad">
        <div class="tf-fcol">${key('f1', 'F1', 'the home page')}${key('f2', 'F2', 'the picked generator\'s page')}</div>
        <div class="tf-diamond">
          <i></i>${key('up', '▲', 'the picked generator: the next rate', ' tf-arrow')}<i></i>
          ${key('left', '◀', 'pick the generator before', ' tf-arrow')}${key('ok', 'OK', 'the picked generator: RUN on or off', ' tf-ok')}${key('right', '▶', 'pick the next generator', ' tf-arrow')}
          <i></i>${key('down', '▼', 'the picked generator: the rate before', ' tf-arrow')}<i></i>
        </div>
        <div class="tf-fcol">${key('esc', 'ESC', 'home, nothing picked')}</div>
        <div class="tf-fcol">${[1, 10].map((p) => key(`pps${p}`, `${p}PPS`, speaker.playing === PPS_BASE + p ? `the ${p} pulses a second on this computer's speaker: press to stop` : `${p} pulse${p > 1 ? 's' : ''} a second as clicks on this computer's speaker, on the UTC second. LOUD: turn the volume down, then press twice`, ` tf-pps${speaker.playing === PPS_BASE + p ? ' lit' : ''}${this.armed === 100 + p ? ' armed' : ''}`)).join('')}</div>
      </div>
      <ul class="tf-status">
        <li>${lampHtml('green', sync && nrc)}REF TIME</li>
        <li>${lampHtml('green', on && this.gens.some(runs))}TIME SERVICE</li>
        <li>${lampHtml('green', on)}NETWORK</li>
        <li>${lampHtml('red', !on || (!!this.ntp && !nrc))}ALARM</li>
      </ul>
    </div>`;
  }

  private card(c: Card): string {
    const span = HALVES[c.kind];
    let name = '', body = '', extra = '', title = '';
    if (c.kind === 'ptp') {
      const k = this.ptpList()[c.i], live = !!k && !k.gone && k.online !== false;
      name = `PTP-RX ${c.i + 1}`;
      title = k ? `PTP-RX ${c.i + 1}: clock ${k.clock_identity ?? '?'}, PTPv${k.version ?? 2}, domain ${k.domain ?? '?'}${k.interface ? ` on ${k.interface}` : ''}` : `PTP-RX ${c.i + 1}: no PTP clock heard for this card yet`;
      body = `<div class="tf-lamps">${lampCell('green', !!k?.is_grandmaster && live, 'GM')}${lampCell('green', live, 'RX')}</div>
        <div class="tf-glass tf-small">${[0, 1, 2, 3, 4].map((l) => dotLine(`data-tf-ptp="${c.i}:${l}"`, 6)).join('')}</div>
        <div class="tf-legend">ID<br>ID<br>DOMAIN<br>CLASS<br>PTP−NTP µs</div>`;
    } else if (c.kind === 'ntp') {
      const s = this.server(c.i), p = s.probe, answers = p?.state === 'standby';
      name = `NTP ${c.i + 1}`;
      title = `NTP ${c.i + 1}: ${s.name} (National Research Council Canada), as the Tap's own NTP query finds it${s.primary ? '. PRIMARY: the clock follows it' : ''}`;
      body = `<div class="tf-host">${esc(s.name)}</div>
        <div class="tf-lamps">${lampCell('green', s.primary, 'PRIMARY')}${lampCell('green', answers, 'ANSWER')}${lampCell('red', ltc.online && !!this.ntp && !!p && !answers, 'FAIL')}${lampCell('green', !!this.ntp?.synchronized, 'SYNC')}</div>
        <div class="tf-glass">${[0, 1, 2, 3, 4].map((l) => dotLine(`data-tf-ntp="${c.i}:${l}"`, 10)).join('')}</div>
        <div class="tf-legend">STATE · OFFSET ms · DELAY ms · STRATUM · ANSWERED UTC</div>`;
    } else if (c.kind === 'chg') {
      const a = this.server(0).primary, b = this.server(1).primary, neither = !!this.ntp && !a && !b;
      name = 'CHANGE';
      title = 'CHANGEOVER: which NRC server the clock follows';
      body = `<div class="tf-lamps tf-col">${lampCell('green', a, 'NTP 1')}${lampCell('green', b, 'NTP 2')}${lampCell('red', neither, 'ALARM')}</div>
        ${neither && this.ntp?.fix ? `<button type="button" class="tf-btn" data-tf-fix title="${esc(this.ntp.fix.title)}: the commands that make the clock follow the NRC">FIX</button>` : ''}`;
    } else if (c.kind === 'watch') {
      const on = ltc.online, a = readerOf(ltc.state, 0), b = readerOf(ltc.state, 1);
      name = 'WATCH';
      title = 'WATCH: two LTC readers (the Tap\'s TC-R receivers 1 and 2) and B − A';
      body = `<div class="tf-lamps">${lampCell('green', on, 'RUN')}${lampCell('green', !!a?.locked, 'A')}${lampCell('green', !!b?.locked, 'B')}${lampCell('red', !on, 'ERR')}</div>
        ${[0, 1].map((i) => `<div class="tf-watch"><small>LTC ${i ? 'B' : 'A'}</small>${pick(i)}<div class="tf-glass">${dotLine(`data-tf-rx="${i}"`, 11)}</div></div>`).join('')}
        <div class="tf-watch"><small>B − A</small><div class="tf-glass">${dotLine('data-tf-diff="f"', 11)}${dotLine('data-tf-diff="ms"', 11)}</div></div>`;
    } else {
      const n = c.n, g = this.gens[n - 1]!, r = rateOf(g), run = runs(g), playing = speaker.playing === SPK_BASE + n;
      name = `TCG ${n}`;
      title = `TCG ${n}: LTC ${r.name} ${REF_WORD[g.ref]}, the flow wbs-ltc-${g.rate}-${g.ref}. Touch the card to pick it on the front panel`;
      extra = ` data-tf-tcg="${n}"`;
      const d = (k: string, face: string, does: string) =>
        `<button type="button" class="tf-key tf-dkey" data-tf-gen="${k}" data-tf-n="${n}" title="${esc(`TCG ${n} ${face}: ${does}`)}" aria-label="${esc(`TCG ${n} ${face}: ${does}`)}">${face}</button>`;
      const runWhy = !ltc.online ? 'Start the Ward-Beck Audio Tap: it makes the timecode' : isHouse(g) ? 'TC100 UTC always runs: the house timecode' : 'RUN: the timecode and its transmitter on or off';
      body = `<div class="tf-lamps">${lampCell('green', run, 'RUN')}${lampCell('green', ltc.online && (g.ref !== 'utc' || !!ltc.state?.ntp.synchronized), 'REF')}${lampCell('yellow', playing || this.armed === n, 'SPK')}</div>
        <div class="tf-glass tf-small">${[0, 1, 2, 3].map((l) => dotLine(`data-tf-tc="${n}:${l}"`, 6)).join('')}</div>
        <div class="tf-diamond tf-gen-diamond">
          <i></i>${d('up', '▲', 'the next rate')}<i></i>
          ${d('left', '◀', 'the reference before')}<button type="button" class="tf-key tf-dkey tf-run${run ? ' lit' : ''}" data-tf-gen="run" data-tf-n="${n}" aria-pressed="${run}"${!ltc.online || isHouse(g) ? ' disabled' : ''} title="${esc(runWhy)}" aria-label="TCG ${n} RUN">RUN</button>${d('right', '▶', 'the next reference')}
          <i></i>${d('down', '▼', 'the rate before')}<i></i>
        </div>
        <button type="button" class="tf-btn tf-spk${playing ? ' lit' : ''}${this.armed === n ? ' armed' : ''}" data-tf-gen="spk" data-tf-n="${n}" aria-pressed="${playing}"
          title="${esc(playing ? `TCG ${n} is on this computer's speaker: press to stop` : `TCG ${n}'s LTC on this computer's speaker. LTC is a LOUD, harsh buzz: turn the volume down, then press twice`)}">SPK</button>`;
    }
    const sel = c.kind === 'tcg' && c.n === this.picked ? ' tf-picked' : '';
    return `<div class="tf-card tf-${c.kind}${sel}" style="grid-column:span ${span}"${extra} title="${esc(title)}">
      <div class="tf-card-name">${esc(name)}</div>${body}
    </div>`;
  }

  // ───── the keys ─────

  /** A touch inside the face. Returns true when it was one of the face's. */
  touch(t: Element): boolean {
    if (t.closest('[data-tf-fix]')) { this.openFix(); return true; }
    const f = t.closest<HTMLButtonElement>('[data-tf-front]');
    if (f) { this.front(f.dataset.tfFront!); return true; }
    const g = t.closest<HTMLButtonElement>('[data-tf-gen]');
    if (g) { if (!g.disabled) this.genKey(+g.dataset.tfN!, g.dataset.tfGen!); return true; }
    const card = t.closest<HTMLElement>('[data-tf-tcg]');
    if (card && !t.closest('select')) { this.picked = +card.dataset.tfTcg!; this.page = 'gen'; this.save(); this.changed(); return true; }
    return false;
  }

  /** Steps the rate (▲ ▼) or the reference (◀ ▶) of TCG `n`. */
  private step(n: number, k: string): void {
    const g = this.gens[n - 1]!;
    if (k === 'up' || k === 'down') {
      const i = RATES.findIndex((r) => r.key === g.rate), by = k === 'up' ? 1 : RATES.length - 1;
      g.rate = RATES[(i + by) % RATES.length]!.key;
    } else {
      const i = REFS.indexOf(g.ref), by = k === 'right' ? 1 : REFS.length - 1;
      g.ref = REFS[(i + by) % REFS.length]!;
    }
    if (speaker.playing === SPK_BASE + n) speaker.retune(rateOf(g), ltc.shift(g.rate, g.ref));
  }

  private toggleRun(g: Gen): void {
    if (ltc.online && !isHouse(g)) void ltc.setActive(g.rate, g.ref, !ltc.active(g.rate, g.ref));
  }

  private genKey(n: number, k: string): void {
    const g = this.gens[n - 1]!;
    this.picked = n;
    if (k === 'spk') { this.speakerKey(n); return; }
    if (this.page !== 'warn') this.page = 'gen';
    if (k === 'run') this.toggleRun(g); else this.step(n, k);
    this.save();
    this.changed();
  }

  /** SPK: the first press arms it and the display warns; a second within 6 s plays; on the one playing, stop. */
  private speakerKey(n: number): void {
    const id = SPK_BASE + n, g = this.gens[n - 1]!;
    if (speaker.playing === id) { speaker.stop(); this.armed = 0; this.page = 'gen'; }
    else if (this.armed === n && performance.now() - this.armedAt < ARM_MS) {
      this.armed = 0; this.page = 'gen';
      void speaker.play(id, rateOf(g), ltc.shift(g.rate, g.ref));
    } else {
      this.armed = n; this.armedAt = performance.now(); this.page = 'warn';
      setTimeout(() => { if (this.armed === n && performance.now() - this.armedAt >= ARM_MS - 50) { this.armed = 0; if (this.page === 'warn') this.page = 'gen'; this.changed(); } }, ARM_MS);
    }
    this.save();
    this.changed();
  }

  /** 1PPS / 10PPS (user, 2026-12-17: "complete all those things", the pulses of the original's spare slot): clicks on the
   *  speaker on the UTC second, as SPK: the first press arms and warns, a second within 6 s plays, on the one playing stops. */
  private pulseKey(p: 1 | 10): void {
    const id = PPS_BASE + p;
    if (speaker.playing === id) { speaker.stop(); this.armed = 0; this.page = 'home'; }
    else if (this.armed === 100 + p && performance.now() - this.armedAt < ARM_MS) {
      this.armed = 0; this.page = 'home';
      void speaker.play(id, { num: 25, den: 1, drop: false }, 0, p);
    } else {
      this.armed = 100 + p; this.armedAt = performance.now(); this.page = 'warn';
      setTimeout(() => { if (this.armed === 100 + p && performance.now() - this.armedAt >= ARM_MS - 50) { this.armed = 0; if (this.page === 'warn') this.page = 'home'; this.changed(); } }, ARM_MS);
    }
    this.changed();
  }

  private front(k: string): void {
    if (k === 'pps1' || k === 'pps10') { this.pulseKey(k === 'pps1' ? 1 : 10); return; }
    const n = this.picked;
    if (k === 'f1') { this.page = 'home'; this.armed = 0; }
    else if (k === 'esc') { this.page = 'home'; this.picked = 0; this.armed = 0; }
    else if (k === 'f2') this.page = n ? 'gen' : 'home';
    else if (k === 'left' || k === 'right') {
      const from = n || (k === 'right' ? 8 : 1);
      this.picked = ((from - 1 + (k === 'right' ? 1 : 7)) % 8) + 1;
      this.page = 'gen';
    } else if (!n) { this.picked = 1; this.page = 'gen'; }
    else if (k === 'up' || k === 'down') { this.step(n, k); this.page = 'gen'; }
    else if (k === 'ok') { this.toggleRun(this.gens[n - 1]!); this.page = 'gen'; }
    this.save();
    this.changed();
  }

  /** The Tap's prompt: its commands that make the clock follow the NRC, each with COPY. */
  private openFix(): void {
    const fix = this.ntp?.fix;
    if (!fix) return;
    this.fixBox?.remove();
    const box = document.createElement('div');
    box.className = 'pg-fix-backdrop';
    box.innerHTML = `<div class="pg-fix" role="dialog" aria-modal="true" aria-labelledby="tfFixTitle">
        <div class="pg-fix-kicker">M752F TIME CODE FRAME · NTP</div>
        <h3 id="tfFixTitle">${esc(fix.title)}</h3>
        <p class="pg-fix-why">${esc(fix.why)}</p>
        ${(fix.options ?? []).map((o, i) => `<div class="pg-fix-opt"><div class="pg-fix-opt-head"><b>${esc(o.label)}</b>${o.note ? `<span>${esc(o.note)}</span>` : ''}</div>
          <div class="pg-fix-cmd"><code>${esc(o.command)}</code><button type="button" data-tf-copy="${i}">Copy</button></div></div>`).join('')}
        <p class="pg-fix-how">Paste it in a terminal and press Enter (it asks for your password). NTP 1 or NTP 2 lights PRIMARY once the clock follows the NRC.</p>
        <div class="pg-fix-actions"><button type="button" data-tf-close>Not now</button></div>
      </div>`;
    box.addEventListener('click', (e) => {
      const t = e.target as HTMLElement, copy = t.closest<HTMLElement>('[data-tf-copy]');
      if (copy) {
        void navigator.clipboard?.writeText(fix.options?.[+copy.dataset.tfCopy!]?.command ?? '').then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1500); });
        return;
      }
      if (t === box || t.closest('[data-tf-close]')) { box.remove(); this.fixBox = null; }
    });
    document.body.appendChild(box);
    this.fixBox = box;
  }

  // ───── the screens, each frame while the bucket shows ─────

  /** Forgets what the screens show. Why: the face was drawn again. */
  fresh(): void { this.screens.clear(); }

  private lcd(): string[] {
    if (this.page === 'warn' && this.armed > 100) return ['PULSES TO THE SPEAKER', 'LOUD CLICKS!', 'TURN VOLUME DOWN', `${this.armed - 100}PPS AGAIN`];
    if (this.page === 'warn' && this.armed) return ['LTC TO THE SPEAKER', 'LOUD HARSH BUZZ!', 'TURN VOLUME DOWN', `SPK AGAIN: TCG ${this.armed}`];
    const n = this.picked;
    if (this.page === 'gen' && n) {
      const g = this.gens[n - 1]!, r = rateOf(g);
      return [`TCG ${n}   ${r.name}`, `REF ${REF_WORD[g.ref]}`, `RUN ${runs(g) ? 'ON' : ltc.online ? 'OFF' : 'NO TAP'}${speaker.playing === SPK_BASE + n ? '  SPK' : ''}`, label(r, dayNow(ltc.shift(g.rate, g.ref)))];
    }
    const d = new Date(), y = d.getUTCFullYear(), m = d.getUTCMonth() * 3;
    const ref = !ltc.online ? 'NO TAP' : this.server(0).primary ? 'NTP 1 NRC' : this.server(1).primary ? 'NTP 2 NRC CHU' : this.ntp ? 'NOT THE NRC' : '...';
    return [
      `REF ${ref}`,
      `NTP ${ltc.state?.ntp.synchronized ? `${msFrom(this.ntp?.status?.offset)} MS` : 'NOT SYNC'}`,
      `${two(d.getUTCDate())} ${MONTH.slice(m, m + 3)} ${y}|${y - 1967}`,
      `UTC ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`,
    ];
  }

  paint(root: Element): void {
    const q = (s: string) => root.querySelector(s), ink = themeInk(root), now = performance.now();
    if (this.page === 'warn' && now - this.armedAt > ARM_MS) this.page = 'gen';
    const blink = Math.floor(now / 380) % 2 === 0;
    this.lcd().forEach((line, i) => this.screens.put(q(`[data-tf-lcd="${i}"]`), this.page === 'warn' && !blink ? '' : line, LCD_COLS, this.page === 'warn' ? 'yellow' : ink));
    // NTP 1 and NTP 2
    for (const i of [0, 1]) {
      const s = this.server(i), p = s.probe;
      const hms = (t: number) => new Date(t * 1000).toISOString().slice(11, 19);
      const lines = !this.ntp ? ['NO TAP', '', '', '', '']
        : !p ? [s.primary ? 'PRIMARY' : 'ASKING', '', '', '', '']
        : p.state !== 'standby' ? [String(p.state ?? '?').toUpperCase(), p.address ?? '', '', '', '']
        : [s.primary ? 'PRIMARY' : 'STANDBY', msFrom(p.offset), msFrom(p.delay).replace('+', ''), `STRATUM ${p.stratum ?? '-'}`, p.t ? hms(p.t) : '-'];
      lines.forEach((l, k) => this.screens.put(q(`[data-tf-ntp="${i}:${k}"]`), l, 10, s.primary || !this.ntp ? ink : 'red'));
    }
    // PTP-RX 1-4
    const clocks = this.ptpList();
    for (let i = 0; i < 4; i++) {
      const c = clocks[i];
      const id = String(c?.clock_identity ?? '').replace(/-/g, '');
      const lines = !c ? [this.ptpAnswered ? 'NO PTP' : 'NO TAP', '', '', '', '']
        : c.gone ? ['GONE', '', '', '', '']
        : [id.slice(0, 6), id.slice(-6), `D ${c.domain ?? '-'}`, `CL ${c.clock_class ?? '-'}`, usFrom(c.ptp_offset?.ptp_minus_ntp_ns)];
      lines.forEach((l, k) => this.screens.put(q(`[data-tf-ptp="${i}:${k}"]`), l, 6, !c || c.gone ? 'red' : ink));
    }
    // WATCH
    for (const i of [0, 1]) {
      const r = readerOf(ltc.state, i);
      this.screens.put(q(`[data-tf-rx="${i}"]`), !ltc.online ? 'NO TAP' : r?.locked && r.tc ? r.tc : r?.source ? 'NO LOCK' : 'PICK ONE', 11, r?.locked ? ink : 'red');
    }
    const diff = compareText(ltc.state?.compare);
    this.screens.put(q('[data-tf-diff="f"]'), diff.f, 11, ltc.state?.compare?.locked ? ink : 'red');
    this.screens.put(q('[data-tf-diff="ms"]'), diff.ms, 11, ink);
    // TCG 1-8
    this.gens.forEach((g, i) => {
      const n = i + 1, r = rateOf(g), shown = runs(g) || speaker.playing === SPK_BASE + n;
      const tc = shown ? label(r, dayNow(ltc.shift(g.rate, g.ref))) : '--:--:--:--';
      const lines = [r.name.replace(' DF', 'D'), REF_WORD[g.ref], tc.slice(0, 5), tc.slice(6)];
      lines.forEach((l, k) => this.screens.put(q(`[data-tf-tc="${n}:${k}"]`), l, 6, shown ? ink : 'red'));
    });
    root.querySelectorAll<HTMLElement>('.tf-spk.armed, .tf-pps.armed').forEach((b) => b.classList.toggle('blink', blink));
  }

  /** The API card of a RUN key (the hover lens). */
  apiOf(el: Element): ApiTarget | null {
    const b = el.closest<HTMLElement>('.tf-frame [data-tf-gen="run"]');
    if (!b) return null;
    const n = +b.dataset.tfN!, g = this.gens[n - 1]!, on = runs(g);
    return {
      module: `M752F TCG ${n}`, does: `LTC ${rateOf(g).name} ${REF_WORD[g.ref]} on wbs-ltc-${g.rate}-${g.ref}`, control: 'RUN',
      value: on ? 'ON' : 'OFF', range: 'on / off', method: 'POST', path: '/api/ltc', body: { key: g.rate, ref: g.ref, active: !on },
      read: `/api/ltc → .rates[key=${g.rate}].gens[ref=${g.ref}].active`,
    };
  }
}
