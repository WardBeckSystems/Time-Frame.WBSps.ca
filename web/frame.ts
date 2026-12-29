/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * M752F `TIME CODE FRAME`, ten modules wide: a front panel over a row of twenty half-width cards.
 *
 *   front panel   the display (four lines: the reference, NTP (Network Time Protocol), the date, UTC (Coordinated
 *                 Universal Time); or the picked generator), the keys (`F1` home page, `F2` the picked generator's
 *                 page, `ESC` home and nothing picked; the diamond: ◀ ▶ walk `TCG 1` … `8`, ▲ ▼ its rate, `OK` its
 *                 `RUN`) and four lamps:
 *                   `REF TIME`      the Tap's clock follows the NRC (National Research Council Canada) over NTP
 *                   `TIME SERVICE`  a generator runs
 *                   `NETWORK`       the Tap answers
 *                   `ALARM`         no Tap, or the clock does not follow the NRC
 *   `PTP-RX 1-4`  the first four PTP (Precision Time Protocol) clocks the Tap hears (GET /api/aoip/multicast
 *                 .ptp.clocks), kept in name order so a card never jumps; one that stops being heard says `GONE`
 *   `NTP 1`, `NTP 2`  the NRC servers time.nrc.ca and time.chu.nrc.ca, as the Tap's own NTP query finds them
 *                 (GET /api/ntp .probes); `PRIMARY` on the one the clock follows (.nrc_servers[].primary)
 *   `CHANGEOVER`  which NRC server leads; neither: `ALARM`, and `FIX` opens the Tap's own commands that make the clock
 *                 follow the NRC (.fix)
 *   `WATCH`       two LTC (Linear Timecode) readers (the Tap's `TC-R` receivers 1 and 2, picked from the same list as
 *                 TIMING ▸ LTC), their timecodes and B − A
 *   `TCG 1-8`     each one of the Tap's LTC generators, TCG (Time Code Generator) (GET /api/ltc .rates[].gens[]):
 *                 ▲ ▼ its rate, ◀ ▶ its reference (UTC, COMPUTER, OFFSET), `RUN` in the middle; `SPK` plays its LTC on
 *                 this browser's speaker after a loud warning (LTC.WBSps.ca ltc-speaker.ts). Two cards on the same
 *                 rate and reference are the same generator.
 */

import { ltc, label, RATES, REFERENCES, compareText, readerOf, type Rate, type Reference } from '../../SUB MODULE - LTC.WBSps.ca/web/ltc';
import { pick } from '../../SUB MODULE - LTC.WBSps.ca/web/TCR';
import { speaker } from '../../SUB MODULE - LTC.WBSps.ca/web/ltc-speaker';
import { tapBase } from '../../src/core/tap-base';
import type { ApiTarget } from '../../src/app/api-hover';
import { two, lampHtml, lampCell, dotLine, themeInk, Screens } from './look';
import { escapeMarkup } from '../../src/core/escape-markup';

/** One generator card: its rate key and its reference. */
interface Generator { rate: string; ref: Reference }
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
const REFERENCE_WORD: Record<Reference, string> = { utc: 'UTC', computer: 'COMP', offset: 'OFFS', tai: 'TAI' };
const MONTH = 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC';
/** The speaker's number for TCG number `n` is SPEAKER_BASE + `n` (the other faces use 1-8, 101-110 and 300). */
export const SPEAKER_BASE = 500;
/** The speaker's number for the pulses: PULSE_BASE + 1 (1PPS) or + 10 (10PPS); armed, they are 100 + 1 or 100 + 10. */
const PULSE_BASE = 600;
/** How long a `SPK` press stays armed, milliseconds. */
const ARM_MILLISECONDS = 6000;
/** The screen of the front panel: four lines of this many letters. */
const LCD_COLUMNS = 20;

/** The cards under the panel, left to right, in half modules: 4 + 2 + 1 + 2 + 3 + 8 = 20 halves = ten modules. */
type Card = { kind: 'ptp'; index: number } | { kind: 'ntp'; index: number } | { kind: 'chg' } | { kind: 'watch' } | { kind: 'tcg'; number: number };
const CARDS: Card[] = [
  { kind: 'ptp', index: 0 }, { kind: 'ptp', index: 1 }, { kind: 'ptp', index: 2 }, { kind: 'ptp', index: 3 },
  { kind: 'ntp', index: 0 }, { kind: 'chg' }, { kind: 'ntp', index: 1 }, { kind: 'watch' },
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((generatorNumber): Card => ({ kind: 'tcg', number: generatorNumber })),
];
const HALVES: Record<Card['kind'], number> = { ptp: 1, ntp: 2, chg: 1, watch: 3, tcg: 1 };

const rateOf = (generator: Generator): Rate => RATES.find((rate) => rate.key === generator.rate) ?? RATES[0];
/** TC100 UTC is the house timecode: the Tap runs it always (LTC.WBSps.ca). */
const isHouse = (generator: Generator): boolean => generator.rate === '100' && generator.ref === 'utc';
/** The generator runs: the Tap answers, and it is the house timecode or its RUN is on. */
const runs = (generator: Generator): boolean => ltc.online && (isHouse(generator) || ltc.active(generator.rate, generator.ref));
/** Seconds after midnight now, `shift` seconds from UTC. */
const dayNow = (shift: number): number => (((Date.now() / 1000 + shift) % 86400) + 86400) % 86400;

/** `+0.151ms` / `-592us` → `+0.151` (milliseconds, three places), or `-`. */
function millisecondsFrom(text: unknown): string {
  const match = /^\s*([+\-−]?)\s*([\d.]+)\s*(ns|us|µs|ms|s)?\s*$/.exec(String(text ?? ''));
  if (!match) return '-';
  const scale: Record<string, number> = { ns: 1e-6, us: 1e-3, 'µs': 1e-3, ms: 1, s: 1000 };
  const milliseconds = Number(match[2]) * scale[match[3] ?? 'ms']!;
  return `${match[1] === '-' || match[1] === '−' ? '-' : '+'}${milliseconds.toFixed(3)}`;
}
/** Nanoseconds → microseconds for a six-letter line: `+12.3`, `-4521`. */
function microsecondsFrom(nanoseconds: unknown): string {
  if (typeof nanoseconds !== 'number' || !Number.isFinite(nanoseconds)) return '-';
  const microseconds = Math.min(99999, Math.abs(nanoseconds) / 1000);
  return `${nanoseconds < 0 ? '-' : '+'}${microseconds < 100 ? microseconds.toFixed(1) : microseconds.toFixed(0)}`;
}
const ptpName = (clock: PtpClock) => `${clock.interface ?? ''}|${clock.network ?? ''}|${clock.domain ?? ''}|${clock.clock_identity ?? ''}`;

function loadGenerators(): { gens: Generator[]; picked: number } {
  const first = (): Generator[] => [...RATES.map((rate): Generator => ({ rate: rate.key, ref: 'utc' })), { rate: '25', ref: 'computer' }];
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    const generators = first().map((fallback, generatorIndex) => {
      const savedGenerator = saved.gens?.[generatorIndex];
      return savedGenerator && RATES.some((rate) => rate.key === savedGenerator.rate) && REFERENCES.includes(savedGenerator.ref) ? { rate: String(savedGenerator.rate), ref: savedGenerator.ref as Reference } : fallback;
    });
    const picked = Number(saved.picked);
    return { gens: generators, picked: picked >= 1 && picked <= 8 ? picked : 0 };
  } catch { return { gens: first(), picked: 0 }; }
}

/** The M752F: its state, its HTML (HyperText Markup Language) and its paint. index.ts puts it in the bucket and calls `changed` to draw again. */
export class FrameFace {
  private generators: Generator[];
  /** the picked TCG (1 … 8), 0: none */
  private picked: number;
  private page: 'home' | 'gen' | 'warn' = 'home';
  /** the `SPK` key armed (a TCG number), and when */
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

  constructor() { ({ gens: this.generators, picked: this.picked } = loadGenerators()); }

  private save(): void {
    try { localStorage.setItem(STORE, JSON.stringify({ gens: this.generators, picked: this.picked })); } catch { /* private mode */ }
  }

  // ───── the Tap ─────

  async readNtp(): Promise<void> {
    let next: NtpReply | null = null;
    try { const response = await fetch(`${tapBase()}/api/ntp`, { cache: 'no-store' }); next = response.ok ? await response.json() : null; } catch { next = null; }
    this.ntp = next;
    this.changed();
  }

  async readPtp(): Promise<void> {
    const before = this.ptpShape();
    let list: PtpClock[] | null = null;
    try { const response = await fetch(`${tapBase()}/api/aoip/multicast`, { cache: 'no-store' }); list = response.ok ? ((await response.json())?.ptp?.clocks ?? []) : null; } catch { list = null; }
    this.ptpAnswered = list !== null;
    const now = new Set<string>();
    for (const clock of list ?? []) { const name = ptpName(clock); now.add(name); this.heard.set(name, { ...clock }); }
    for (const [name, clock] of this.heard) if (!now.has(name)) clock.gone = true;
    if (this.ptpShape() !== before) this.changed();
  }

  private ptpShape(): string {
    return JSON.stringify([this.ptpAnswered, this.ptpList().map((clock) => [ptpName(clock), !!clock.gone, !!clock.is_grandmaster, clock.online])]);
  }
  /** The clocks heard, in name order (a card never jumps). */
  private ptpList(): (PtpClock & { gone?: boolean })[] {
    return [...this.heard.entries()].sort((first, second) => first[0].localeCompare(second[0], undefined, { numeric: true })).map((entry) => entry[1]);
  }

  private server(serverIndex: number): { name: string; probe: Probe | undefined; primary: boolean } {
    const name = NRC[serverIndex]!;
    return { name, probe: this.ntp?.probes?.[name], primary: !!this.ntp?.nrc_servers?.find((server) => server.name === name)?.primary };
  }

  // ───── the HTML ─────

  html(): string {
    return `<section class="wbs-mod tf-mod tf-frame" data-rack-units="10" style="--rack-units:10" aria-label="M752F time code frame">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752F</span></div>
      ${this.panel()}
      <div class="tf-cards">${CARDS.map((card) => this.card(card)).join('')}</div>
      <div class="wbs-mod-does">Time Code Frame · LTC · NTP · PTP</div>
    </section>`;
  }

  private panel(): string {
    const on = ltc.online, sync = !!ltc.state?.ntp.synchronized, nrc = !!this.ntp?.nrc_primary;
    const key = (keyName: string, face: string, does: string, className = '') =>
      `<button type="button" class="tf-key${className}" data-tf-front="${keyName}" title="${escapeMarkup(`${face}: ${does}`)}" aria-label="${escapeMarkup(`${face}: ${does}`)}">${face}</button>`;
    return `<div class="tf-panel">
      <div class="tf-plate"><b>TIME CODE FRAME</b><small>LTC · NTP · PTP</small></div>
      <div class="tf-glass tf-lcd" aria-live="off">${[0, 1, 2, 3].map((lineIndex) => dotLine(`data-tf-lcd="${lineIndex}"`, LCD_COLUMNS)).join('')}</div>
      <div class="tf-pad">
        <div class="tf-fcol">${key('f1', 'F1', 'the home page')}${key('f2', 'F2', 'the picked generator\'s page')}</div>
        <div class="tf-diamond">
          <i></i>${key('up', '▲', 'the picked generator: the next rate', ' tf-arrow')}<i></i>
          ${key('left', '◀', 'pick the generator before', ' tf-arrow')}${key('ok', 'OK', 'the picked generator: RUN on or off', ' tf-ok')}${key('right', '▶', 'pick the next generator', ' tf-arrow')}
          <i></i>${key('down', '▼', 'the picked generator: the rate before', ' tf-arrow')}<i></i>
        </div>
        <div class="tf-fcol">${key('esc', 'ESC', 'home, nothing picked')}</div>
        <div class="tf-fcol">${[1, 10].map((pulsesPerSecond) => key(`pps${pulsesPerSecond}`, `${pulsesPerSecond}PPS`, speaker.playing === PULSE_BASE + pulsesPerSecond ? `the ${pulsesPerSecond} pulses a second on this computer's speaker: press to stop` : `${pulsesPerSecond} pulse${pulsesPerSecond > 1 ? 's' : ''} a second as clicks on this computer's speaker, on the UTC second. LOUD: turn the volume down, then press twice`, ` tf-pps${speaker.playing === PULSE_BASE + pulsesPerSecond ? ' lit' : ''}${this.armed === 100 + pulsesPerSecond ? ' armed' : ''}`)).join('')}</div>
      </div>
      <ul class="tf-status">
        <li>${lampHtml('green', sync && nrc)}REF TIME</li>
        <li>${lampHtml('green', on && this.generators.some(runs))}TIME SERVICE</li>
        <li>${lampHtml('green', on)}NETWORK</li>
        <li>${lampHtml('red', !on || (!!this.ntp && !nrc))}ALARM</li>
      </ul>
    </div>`;
  }

  private card(card: Card): string {
    const span = HALVES[card.kind];
    let name = '', body = '', extra = '', title = '';
    if (card.kind === 'ptp') {
      const clock = this.ptpList()[card.index], live = !!clock && !clock.gone && clock.online !== false;
      name = `PTP-RX ${card.index + 1}`;
      title = clock ? `PTP-RX ${card.index + 1}: clock ${clock.clock_identity ?? '?'}, PTPv${clock.version ?? 2}, domain ${clock.domain ?? '?'}${clock.interface ? ` on ${clock.interface}` : ''}` : `PTP-RX ${card.index + 1}: no PTP clock heard for this card yet`;
      body = `<div class="tf-lamps">${lampCell('green', !!clock?.is_grandmaster && live, 'GM')}${lampCell('green', live, 'RX')}</div>
        <div class="tf-glass tf-small">${[0, 1, 2, 3, 4].map((lineIndex) => dotLine(`data-tf-ptp="${card.index}:${lineIndex}"`, 6)).join('')}</div>
        <div class="tf-legend">ID<br>ID<br>DOMAIN<br>CLASS<br>PTP−NTP µs</div>`;
    } else if (card.kind === 'ntp') {
      const server = this.server(card.index), probe = server.probe, answers = probe?.state === 'standby';
      name = `NTP ${card.index + 1}`;
      title = `NTP ${card.index + 1}: ${server.name} (National Research Council Canada), as the Tap's own NTP query finds it${server.primary ? '. PRIMARY: the clock follows it' : ''}`;
      body = `<div class="tf-host">${escapeMarkup(server.name)}</div>
        <div class="tf-lamps">${lampCell('green', server.primary, 'PRIMARY')}${lampCell('green', answers, 'ANSWER')}${lampCell('red', ltc.online && !!this.ntp && !!probe && !answers, 'FAIL')}${lampCell('green', !!this.ntp?.synchronized, 'SYNC')}</div>
        <div class="tf-glass">${[0, 1, 2, 3, 4].map((lineIndex) => dotLine(`data-tf-ntp="${card.index}:${lineIndex}"`, 10)).join('')}</div>
        <div class="tf-legend">STATE · OFFSET ms · DELAY ms · STRATUM · ANSWERED UTC</div>`;
    } else if (card.kind === 'chg') {
      const firstLeads = this.server(0).primary, secondLeads = this.server(1).primary, neither = !!this.ntp && !firstLeads && !secondLeads;
      name = 'CHANGE';
      title = 'CHANGEOVER: which NRC server the clock follows';
      body = `<div class="tf-lamps tf-col">${lampCell('green', firstLeads, 'NTP 1')}${lampCell('green', secondLeads, 'NTP 2')}${lampCell('red', neither, 'ALARM')}</div>
        ${neither && this.ntp?.fix ? `<button type="button" class="tf-btn" data-tf-fix title="${escapeMarkup(this.ntp.fix.title)}: the commands that make the clock follow the NRC">FIX</button>` : ''}`;
    } else if (card.kind === 'watch') {
      const on = ltc.online, firstReader = readerOf(ltc.state, 0), secondReader = readerOf(ltc.state, 1);
      name = 'WATCH';
      title = 'WATCH: two LTC readers (the Tap\'s TC-R receivers 1 and 2) and B − A';
      body = `<div class="tf-lamps">${lampCell('green', on, 'RUN')}${lampCell('green', !!firstReader?.locked, 'A')}${lampCell('green', !!secondReader?.locked, 'B')}${lampCell('red', !on, 'ERR')}</div>
        ${[0, 1].map((readerIndex) => `<div class="tf-watch"><small>LTC ${readerIndex ? 'B' : 'A'}</small>${pick(readerIndex)}<div class="tf-glass">${dotLine(`data-tf-rx="${readerIndex}"`, 11)}</div></div>`).join('')}
        <div class="tf-watch"><small>B − A</small><div class="tf-glass">${dotLine('data-tf-diff="f"', 11)}${dotLine('data-tf-diff="ms"', 11)}</div></div>`;
    } else {
      const generatorNumber = card.number, generator = this.generators[generatorNumber - 1]!, rate = rateOf(generator), run = runs(generator), playing = speaker.playing === SPEAKER_BASE + generatorNumber;
      name = `TCG ${generatorNumber}`;
      title = `TCG ${generatorNumber}: LTC ${rate.name} ${REFERENCE_WORD[generator.ref]}, the flow wbs-ltc-${generator.rate}-${generator.ref}. Touch the card to pick it on the front panel`;
      extra = ` data-tf-tcg="${generatorNumber}"`;
      const diamondKey = (keyName: string, face: string, does: string) =>
        `<button type="button" class="tf-key tf-dkey" data-tf-gen="${keyName}" data-tf-n="${generatorNumber}" title="${escapeMarkup(`TCG ${generatorNumber} ${face}: ${does}`)}" aria-label="${escapeMarkup(`TCG ${generatorNumber} ${face}: ${does}`)}">${face}</button>`;
      const runWhy = !ltc.online ? 'Start the Ward-Beck Audio Tap: it makes the timecode' : isHouse(generator) ? 'TC100 UTC always runs: the house timecode' : 'RUN: the timecode and its transmitter on or off';
      body = `<div class="tf-lamps">${lampCell('green', run, 'RUN')}${lampCell('green', ltc.online && (generator.ref !== 'utc' || !!ltc.state?.ntp.synchronized), 'REF')}${lampCell('yellow', playing || this.armed === generatorNumber, 'SPK')}</div>
        <div class="tf-glass tf-small">${[0, 1, 2, 3].map((lineIndex) => dotLine(`data-tf-tc="${generatorNumber}:${lineIndex}"`, 6)).join('')}</div>
        <div class="tf-diamond tf-gen-diamond">
          <i></i>${diamondKey('up', '▲', 'the next rate')}<i></i>
          ${diamondKey('left', '◀', 'the reference before')}<button type="button" class="tf-key tf-dkey tf-run${run ? ' lit' : ''}" data-tf-gen="run" data-tf-n="${generatorNumber}" aria-pressed="${run}"${!ltc.online || isHouse(generator) ? ' disabled' : ''} title="${escapeMarkup(runWhy)}" aria-label="TCG ${generatorNumber} RUN">RUN</button>${diamondKey('right', '▶', 'the next reference')}
          <i></i>${diamondKey('down', '▼', 'the rate before')}<i></i>
        </div>
        <button type="button" class="tf-btn tf-spk${playing ? ' lit' : ''}${this.armed === generatorNumber ? ' armed' : ''}" data-tf-gen="spk" data-tf-n="${generatorNumber}" aria-pressed="${playing}"
          title="${escapeMarkup(playing ? `TCG ${generatorNumber} is on this computer's speaker: press to stop` : `TCG ${generatorNumber}'s LTC on this computer's speaker. LTC is a LOUD, harsh buzz: turn the volume down, then press twice`)}">SPK</button>`;
    }
    const pickedClass = card.kind === 'tcg' && card.number === this.picked ? ' tf-picked' : '';
    return `<div class="tf-card tf-${card.kind}${pickedClass}" style="grid-column:span ${span}"${extra} title="${escapeMarkup(title)}">
      <div class="tf-card-name">${escapeMarkup(name)}</div>${body}
    </div>`;
  }

  // ───── the keys ─────

  /** A touch inside the face. Returns true when it was one of the face's. */
  touch(target: Element): boolean {
    if (target.closest('[data-tf-fix]')) { this.openFix(); return true; }
    const frontKey = target.closest<HTMLButtonElement>('[data-tf-front]');
    if (frontKey) { this.front(frontKey.dataset.tfFront!); return true; }
    const generatorKey = target.closest<HTMLButtonElement>('[data-tf-gen]');
    if (generatorKey) { if (!generatorKey.disabled) this.pressGeneratorKey(+generatorKey.dataset.tfN!, generatorKey.dataset.tfGen!); return true; }
    const card = target.closest<HTMLElement>('[data-tf-tcg]');
    if (card && !target.closest('select')) { this.picked = +card.dataset.tfTcg!; this.page = 'gen'; this.save(); this.changed(); return true; }
    return false;
  }

  /** Steps the rate (▲ ▼) or the reference (◀ ▶) of TCG `n`. */
  private step(generatorNumber: number, keyName: string): void {
    const generator = this.generators[generatorNumber - 1]!;
    if (keyName === 'up' || keyName === 'down') {
      const rateIndex = RATES.findIndex((rate) => rate.key === generator.rate), by = keyName === 'up' ? 1 : RATES.length - 1;
      generator.rate = RATES[(rateIndex + by) % RATES.length]!.key;
    } else {
      const referenceIndex = REFERENCES.indexOf(generator.ref), by = keyName === 'right' ? 1 : REFERENCES.length - 1;
      generator.ref = REFERENCES[(referenceIndex + by) % REFERENCES.length]!;
    }
    if (speaker.playing === SPEAKER_BASE + generatorNumber) speaker.retune(rateOf(generator), ltc.shift(generator.rate, generator.ref));
  }

  private toggleRun(generator: Generator): void {
    if (ltc.online && !isHouse(generator)) void ltc.setActive(generator.rate, generator.ref, !ltc.active(generator.rate, generator.ref));
  }

  private pressGeneratorKey(generatorNumber: number, keyName: string): void {
    const generator = this.generators[generatorNumber - 1]!;
    this.picked = generatorNumber;
    if (keyName === 'spk') { this.speakerKey(generatorNumber); return; }
    if (this.page !== 'warn') this.page = 'gen';
    if (keyName === 'run') this.toggleRun(generator); else this.step(generatorNumber, keyName);
    this.save();
    this.changed();
  }

  /** `SPK`: the first press arms it and the display warns; a second within 6 seconds plays; on the one playing, stop. */
  private speakerKey(generatorNumber: number): void {
    const id = SPEAKER_BASE + generatorNumber, generator = this.generators[generatorNumber - 1]!;
    if (speaker.playing === id) { speaker.stop(); this.armed = 0; this.page = 'gen'; }
    else if (this.armed === generatorNumber && performance.now() - this.armedAt < ARM_MILLISECONDS) {
      this.armed = 0; this.page = 'gen';
      void speaker.play(id, rateOf(generator), ltc.shift(generator.rate, generator.ref));
    } else {
      this.armed = generatorNumber; this.armedAt = performance.now(); this.page = 'warn';
      setTimeout(() => { if (this.armed === generatorNumber && performance.now() - this.armedAt >= ARM_MILLISECONDS - 50) { this.armed = 0; if (this.page === 'warn') this.page = 'gen'; this.changed(); } }, ARM_MILLISECONDS);
    }
    this.save();
    this.changed();
  }

  /** 1PPS / 10PPS (user, 2026-12-17: "complete all those things", the pulses of the original's spare slot): clicks on the
   *  speaker on the UTC second, as `SPK`: the first press arms and warns, a second within 6 seconds plays, on the one playing stops. */
  private pulseKey(pulsesPerSecond: 1 | 10): void {
    const id = PULSE_BASE + pulsesPerSecond;
    if (speaker.playing === id) { speaker.stop(); this.armed = 0; this.page = 'home'; }
    else if (this.armed === 100 + pulsesPerSecond && performance.now() - this.armedAt < ARM_MILLISECONDS) {
      this.armed = 0; this.page = 'home';
      void speaker.play(id, { num: 25, den: 1, drop: false }, 0, pulsesPerSecond);
    } else {
      this.armed = 100 + pulsesPerSecond; this.armedAt = performance.now(); this.page = 'warn';
      setTimeout(() => { if (this.armed === 100 + pulsesPerSecond && performance.now() - this.armedAt >= ARM_MILLISECONDS - 50) { this.armed = 0; if (this.page === 'warn') this.page = 'home'; this.changed(); } }, ARM_MILLISECONDS);
    }
    this.changed();
  }

  private front(keyName: string): void {
    if (keyName === 'pps1' || keyName === 'pps10') { this.pulseKey(keyName === 'pps1' ? 1 : 10); return; }
    const picked = this.picked;
    if (keyName === 'f1') { this.page = 'home'; this.armed = 0; }
    else if (keyName === 'esc') { this.page = 'home'; this.picked = 0; this.armed = 0; }
    else if (keyName === 'f2') this.page = picked ? 'gen' : 'home';
    else if (keyName === 'left' || keyName === 'right') {
      const from = picked || (keyName === 'right' ? 8 : 1);
      this.picked = ((from - 1 + (keyName === 'right' ? 1 : 7)) % 8) + 1;
      this.page = 'gen';
    } else if (!picked) { this.picked = 1; this.page = 'gen'; }
    else if (keyName === 'up' || keyName === 'down') { this.step(picked, keyName); this.page = 'gen'; }
    else if (keyName === 'ok') { this.toggleRun(this.generators[picked - 1]!); this.page = 'gen'; }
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
        <h3 id="tfFixTitle">${escapeMarkup(fix.title)}</h3>
        <p class="pg-fix-why">${escapeMarkup(fix.why)}</p>
        ${(fix.options ?? []).map((option, optionIndex) => `<div class="pg-fix-opt"><div class="pg-fix-opt-head"><b>${escapeMarkup(option.label)}</b>${option.note ? `<span>${escapeMarkup(option.note)}</span>` : ''}</div>
          <div class="pg-fix-cmd"><code>${escapeMarkup(option.command)}</code><button type="button" data-tf-copy="${optionIndex}">Copy</button></div></div>`).join('')}
        <p class="pg-fix-how">Paste it in a terminal and press Enter (it asks for your password). NTP 1 or NTP 2 lights PRIMARY once the clock follows the NRC.</p>
        <div class="pg-fix-actions"><button type="button" data-tf-close>Not now</button></div>
      </div>`;
    box.addEventListener('click', (clickEvent) => {
      const target = clickEvent.target as HTMLElement, copy = target.closest<HTMLElement>('[data-tf-copy]');
      if (copy) {
        void navigator.clipboard?.writeText(fix.options?.[+copy.dataset.tfCopy!]?.command ?? '').then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1500); });
        return;
      }
      if (target === box || target.closest('[data-tf-close]')) { box.remove(); this.fixBox = null; }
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
    const picked = this.picked;
    if (this.page === 'gen' && picked) {
      const generator = this.generators[picked - 1]!, rate = rateOf(generator);
      return [`TCG ${picked}   ${rate.name}`, `REF ${REFERENCE_WORD[generator.ref]}`, `RUN ${runs(generator) ? 'ON' : ltc.online ? 'OFF' : 'NO TAP'}${speaker.playing === SPEAKER_BASE + picked ? '  SPK' : ''}`, label(rate, dayNow(ltc.shift(generator.rate, generator.ref)))];
    }
    const date = new Date(), year = date.getUTCFullYear(), monthOffset = date.getUTCMonth() * 3;
    const reference = !ltc.online ? 'NO TAP' : this.server(0).primary ? 'NTP 1 NRC' : this.server(1).primary ? 'NTP 2 NRC CHU' : this.ntp ? 'NOT THE NRC' : '...';
    return [
      `REF ${reference}`,
      `NTP ${ltc.state?.ntp.synchronized ? `${millisecondsFrom(this.ntp?.status?.offset)} MS` : 'NOT SYNC'}`,
      `${two(date.getUTCDate())} ${MONTH.slice(monthOffset, monthOffset + 3)} ${year}|${year - 1967}`,
      `UTC ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}`,
    ];
  }

  paint(root: Element): void {
    const find = (selector: string) => root.querySelector(selector), ink = themeInk(root), now = performance.now();
    if (this.page === 'warn' && now - this.armedAt > ARM_MILLISECONDS) this.page = 'gen';
    const blink = Math.floor(now / 380) % 2 === 0;
    this.lcd().forEach((line, lineIndex) => this.screens.put(find(`[data-tf-lcd="${lineIndex}"]`), this.page === 'warn' && !blink ? '' : line, LCD_COLUMNS, this.page === 'warn' ? 'yellow' : ink));
    // NTP 1 and NTP 2
    for (const serverIndex of [0, 1]) {
      const server = this.server(serverIndex), probe = server.probe;
      const hoursMinutesSeconds = (seconds: number) => new Date(seconds * 1000).toISOString().slice(11, 19);
      const lines = !this.ntp ? ['NO TAP', '', '', '', '']
        : !probe ? [server.primary ? 'PRIMARY' : 'ASKING', '', '', '', '']
        : probe.state !== 'standby' ? [String(probe.state ?? '?').toUpperCase(), probe.address ?? '', '', '', '']
        : [server.primary ? 'PRIMARY' : 'STANDBY', millisecondsFrom(probe.offset), millisecondsFrom(probe.delay).replace('+', ''), `STRATUM ${probe.stratum ?? '-'}`, probe.t ? hoursMinutesSeconds(probe.t) : '-'];
      lines.forEach((line, lineIndex) => this.screens.put(find(`[data-tf-ntp="${serverIndex}:${lineIndex}"]`), line, 10, server.primary || !this.ntp ? ink : 'red'));
    }
    // PTP-RX 1-4
    const clocks = this.ptpList();
    for (let clockIndex = 0; clockIndex < 4; clockIndex++) {
      const clock = clocks[clockIndex];
      const id = String(clock?.clock_identity ?? '').replace(/-/g, '');
      const lines = !clock ? [this.ptpAnswered ? 'NO PTP' : 'NO TAP', '', '', '', '']
        : clock.gone ? ['GONE', '', '', '', '']
        : [id.slice(0, 6), id.slice(-6), `D ${clock.domain ?? '-'}`, `CL ${clock.clock_class ?? '-'}`, microsecondsFrom(clock.ptp_offset?.ptp_minus_ntp_ns)];
      lines.forEach((line, lineIndex) => this.screens.put(find(`[data-tf-ptp="${clockIndex}:${lineIndex}"]`), line, 6, !clock || clock.gone ? 'red' : ink));
    }
    // WATCH
    for (const readerIndex of [0, 1]) {
      const reader = readerOf(ltc.state, readerIndex);
      this.screens.put(find(`[data-tf-rx="${readerIndex}"]`), !ltc.online ? 'NO TAP' : reader?.locked && reader.tc ? reader.tc : reader?.source ? 'NO LOCK' : 'PICK ONE', 11, reader?.locked ? ink : 'red');
    }
    const difference = compareText(ltc.state?.compare);
    this.screens.put(find('[data-tf-diff="f"]'), difference.f, 11, ltc.state?.compare?.locked ? ink : 'red');
    this.screens.put(find('[data-tf-diff="ms"]'), difference.ms, 11, ink);
    // TCG 1-8
    this.generators.forEach((generator, generatorIndex) => {
      const generatorNumber = generatorIndex + 1, rate = rateOf(generator), shown = runs(generator) || speaker.playing === SPEAKER_BASE + generatorNumber;
      const timecode = shown ? label(rate, dayNow(ltc.shift(generator.rate, generator.ref))) : '--:--:--:--';
      const lines = [rate.name.replace(' DF', 'D'), REFERENCE_WORD[generator.ref], timecode.slice(0, 5), timecode.slice(6)];
      lines.forEach((line, lineIndex) => this.screens.put(find(`[data-tf-tc="${generatorNumber}:${lineIndex}"]`), line, 6, shown ? ink : 'red'));
    });
    root.querySelectorAll<HTMLElement>('.tf-spk.armed, .tf-pps.armed').forEach((button) => button.classList.toggle('blink', blink));
  }

  /** The API (Application Programming Interface) card of a `RUN` key (the hover lens). */
  apiOf(element: Element): ApiTarget | null {
    const button = element.closest<HTMLElement>('.tf-frame [data-tf-gen="run"]');
    if (!button) return null;
    const generatorNumber = +button.dataset.tfN!, generator = this.generators[generatorNumber - 1]!, on = runs(generator);
    return {
      module: `M752F TCG ${generatorNumber}`, does: `LTC ${rateOf(generator).name} ${REFERENCE_WORD[generator.ref]} on wbs-ltc-${generator.rate}-${generator.ref}`, control: 'RUN',
      value: on ? 'ON' : 'OFF', range: 'on / off', method: 'POST', path: '/api/ltc', body: { key: generator.rate, ref: generator.ref, active: !on },
      read: `/api/ltc → .rates[key=${generator.rate}].gens[ref=${generator.ref}].active`,
    };
  }
}
