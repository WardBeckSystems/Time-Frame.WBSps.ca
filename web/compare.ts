/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * M752N `GNSS / NTP COMPARE`, five modules wide: the phone's satellite time, a 1PPS (one Pulse Per Second) made from it,
 * and both against NTP (Network Time Protocol). The satellites: GNSS (Global Navigation Satellite System).
 *
 *   RECEIVER window   the receiver's state, how good the place is, the satellite UTC (Coordinated Universal Time) (or which page: `FIX`, `NET`)
 *   lamps             `FIX` (a satellite place) · `SAT TIME` (locked) · `PPS` (the pulse) · `NET` (online)
 *   RECEIVE           the receiver on or off. The browser asks for the location; only the stamp and the accuracy of
 *                     each fix are used. The place itself is never read, kept or sent.
 *   FIX · NET         the receiver window's pages
 *   DELAY             the delay page of the COMPARE window
 *   COMPARE window    GNSS − NTP; the phone's own clock against both; the reference; the delay and the spread
 *   lamps             `NTP` (a reference) · `PPS IN` · `SYNC` (both clocks) · `ERR` (no reference, or a second apart)
 *   PAGE · DIGIT · UP · ZERO   the next page · the delay's next digit · that digit up · the delay to 0
 *   1PPS OUT          the pulse as a click on this browser's speaker on the satellite second: the first press warns,
 *                     the second plays
 *
 * The NTP reference: this computer's clock when the Tap answers that NTP keeps it (GET /api/ntp .synchronized). With
 * no Tap (a phone) a browser cannot speak NTP, so the face asks a web time server, time.akamai.com, over HTTPS (HyperText Transfer Protocol Secure) (eight
 * times a second apart, then every 15 seconds, only while the bucket shows), good to half the trip. The window says which.
 */

import { tapBase } from '../../src/core/tap-base';
import { onShown, isShown, ShownTimer } from '../../src/modules/visible-loop';
import { speaker } from '../../SUB MODULE - LTC.WBSps.ca/web/ltc-speaker';
import { FixTimer, WebClock, signedMilliseconds, RUN_TO_LOCK, type FixState } from './fixclock';
import { two, lampCell, dotLine, themeInk, Screens } from './look';
import { SPEAKER_BASE } from './frame';

const STORE = 'xtm.timeframe.compare';
const WEB_TIME = 'https://time.akamai.com/?ms';
/** the speaker's number for the 1PPS (TCG (Time Code Generator) number `n` of the M752F is SPEAKER_BASE + `n`) */
const PPS_ID = SPEAKER_BASE + 20;
/** the PPS lamp stays lit this long after each second, milliseconds */
const FLASH_MILLISECONDS = 120;
const ARM_MILLISECONDS = 6000;
const COLUMNS = 20;
const DELAY_TOP = 999;
/** the speaker plays pulses at "25 fps" with pps 1: the rate is not used for clicks */
const CLICK_RATE = { num: 25, den: 1, drop: false };

const SAYS: Record<FixState, string> = { off: 'OFF', wait: 'SEARCHING', network: 'NO SATELLITES', phone: 'PHONE CLOCK', lock: 'LOCKED', hold: 'HOLDOVER' };
type Page = 'versus' | 'phone' | 'source' | 'delay';
const PAGES: Page[] = ['versus', 'phone', 'source', 'delay'];
const utcHms = (utcMilliseconds: number) => { const date = new Date(utcMilliseconds); return `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}`; };

export class CompareFace {
  private sats = new FixTimer();
  private web = new WebClock();
  private watchId: number | null = null;
  /** RECEIVE is on (the receiver rests while the bucket is off screen, unless the 1PPS plays) */
  private on = false;
  private fault = '';
  private tap: { synced: boolean; via: string } | null = null;
  private top: 'state' | 'fix' | 'net' = 'state';
  private page: Page = 'versus';
  private digit = 0;
  private delay = 0;
  private armedAt = -Infinity;
  /** the wall clock less the steady clock when last looked: a jump means a sleep or a set clock */
  private wallLess = NaN;
  private playedShift = NaN;
  private asked = 0;
  private askAfter = 0;
  private asking = false;
  private screens = new Screens();
  private root: Element | null = null;

  constructor() {
    try { const savedDelay = Number(JSON.parse(localStorage.getItem(STORE) || '{}').delay); if (savedDelay >= 0 && savedDelay <= DELAY_TOP) this.delay = Math.round(savedDelay); } catch { /* private mode */ }
  }

  html(): string {
    const key = (keyName: string, face: string, does: string) =>
      `<button type="button" class="tf-dome" data-tf-n2="${keyName}" title="${face}: ${does}" aria-label="${face}: ${does}">${face}</button>`;
    const window = (id: string, lines: number) => `<div class="tf-well"><div class="tf-glass tf-big" data-tf-win="${id}">${dotLine('', COLUMNS).repeat(lines)}</div></div>`;
    return `<section class="wbs-mod tf-mod tf-compare" data-rack-units="5" style="--rack-units:5" aria-label="M752N GNSS / NTP compare">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M752N</span></div>
      <div class="tf-n-plate">
        <i class="tf-cap tl"></i><i class="tf-cap tr"></i><i class="tf-cap bl"></i><i class="tf-cap br"></i>
        <div class="tf-n-head">
          <h3 class="tf-n-title">GNSS / NTP COMPARE<small>the phone's satellite time against network time</small></h3>
          <div class="tf-n-jacks">
            <span class="tf-jack"><i class="tf-sma"></i><small>ANT<br>L1 / L5</small></span>
            <button type="button" class="tf-jack tf-out" data-tf-n2="pps" aria-pressed="false" title="1PPS OUT: a click on this computer's speaker on the satellite second. Turn the volume down, then press twice"><i class="tf-bnc"></i><small>1PPS OUT</small></button>
          </div>
        </div>
        <div class="tf-n-row">
          <div class="tf-membrane"><div class="tf-n-cap">RECEIVER</div>${window('rx', 3)}
            <div class="tf-domes">${key('receive', 'RECEIVE', 'the satellite receiver on or off')}${key('fix', 'FIX', 'the fix page')}${key('net', 'NET', 'the network page')}${key('delay', 'DELAY', 'the delay page of COMPARE')}</div></div>
          <div class="tf-n-lamps">${lampCell('green', false, 'FIX', 'fix')}${lampCell('green', false, 'SAT TIME', 'sat')}${lampCell('green', false, 'PPS', 'pps')}${lampCell('green', false, 'NET', 'net')}</div>
        </div>
        <div class="tf-n-row">
          <div class="tf-membrane"><div class="tf-n-cap">COMPARE <span class="tf-n-tab">${lampCell('red', false, 'FAIL', 'fail')}${lampCell('green', false, 'LOCK', 'lock')}</span></div>${window('cmp', 2)}
            <div class="tf-domes">${key('page', 'PAGE', 'the next page')}${key('digit', 'DIGIT', 'the next digit of the delay')}${key('up', 'UP', 'that digit up')}${key('zero', 'ZERO', 'the delay to 0; on another page, back to GNSS − NTP')}</div></div>
          <div class="tf-n-lamps">${lampCell('green', false, 'NTP', 'ntp')}${lampCell('green', false, 'PPS IN', 'in')}${lampCell('green', false, 'SYNC', 'sync')}${lampCell('red', false, 'ERR', 'err')}</div>
        </div>
      </div>
      <div class="wbs-mod-does">GNSS / NTP Compare · 1PPS</div>
    </section>`;
  }

  /** Starts the polls and the receiver's rest. Why: index.ts calls it once with the stage. */
  start(stage: HTMLElement): void {
    onShown(stage, (shown) => { if (shown) this.listen(); else if (speaker.playing !== PPS_ID) this.rest(); });
    new ShownTimer(1000, () => void this.askWeb()).watch(stage);
    new ShownTimer(10000, () => void this.askTap()).watch(stage);
    // while the 1PPS sounds its second follows the satellites, also off screen
    setInterval(() => this.follow(), 1000);
  }

  /** A touch inside the face. Returns true when it was one of its keys. */
  touch(target: Element): boolean {
    const button = target.closest<HTMLElement>('[data-tf-n2]');
    if (!button) return false;
    this.press(button.dataset.tfN2!);
    if (this.root) this.paint(this.root);
    return true;
  }

  private press(key: string): void {
    switch (key) {
      case 'receive': if (this.on) this.switchOff(); else this.switchOn(); this.top = 'state'; return;
      case 'fix': this.top = this.top === 'fix' ? 'state' : 'fix'; return;
      case 'net': this.top = this.top === 'net' ? 'state' : 'net'; return;
      case 'delay': this.page = 'delay'; this.digit = 0; return;
      case 'page': this.page = PAGES[(PAGES.indexOf(this.page) + 1) % PAGES.length]!; this.digit = 0; return;
      case 'pps': this.ppsKey(); return;
    }
    if (this.page !== 'delay') { this.page = key === 'zero' ? 'versus' : 'delay'; return; }
    if (key === 'digit') { this.digit = (this.digit + 1) % 3; return; }
    if (key === 'zero') this.delay = 0;
    else {
      const unit = [100, 10, 1][this.digit]!, digitValue = Math.floor(this.delay / unit) % 10;
      this.delay += digitValue === 9 ? -9 * unit : unit;
    }
    try { localStorage.setItem(STORE, JSON.stringify({ delay: this.delay })); } catch { /* private mode */ }
    this.follow();
  }

  // ───── the receiver ─────

  private switchOn(): void {
    this.fault = '';
    if (!('geolocation' in navigator)) { this.fault = 'NO GNSS HERE'; return; }
    if (!window.isSecureContext) { this.fault = 'NEEDS HTTPS'; return; }
    this.on = true;
    this.listen();
  }
  private switchOff(): void { this.on = false; this.rest(); if (speaker.playing === PPS_ID) speaker.stop(); }

  private listen(): void {
    if (!this.on || this.watchId !== null) return;
    this.sats.begin();
    this.watchId = navigator.geolocation.watchPosition(
      (position) => { this.checkWall(); this.fault = ''; this.sats.feed({ utc: position.timestamp, came: performance.now(), metres: position.coords.accuracy }); },
      (positionError) => {
        if (positionError.code === positionError.PERMISSION_DENIED) { this.fault = 'LOCATION BLOCKED'; this.switchOff(); }
        else if (positionError.code === positionError.POSITION_UNAVAILABLE) this.fault = 'NO POSITION';
      },
      { enableHighAccuracy: true, maximumAge: 0 },
    );
  }
  private rest(): void {
    if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
    this.sats.end();
  }

  /** 1PPS OUT: the first press arms it (the windows warn), a second within 6 seconds plays; while it plays, stop. */
  private ppsKey(): void {
    if (speaker.playing === PPS_ID) { speaker.stop(); return; }
    if (this.satsLess() === null) return;
    if (performance.now() - this.armedAt > ARM_MILLISECONDS) { this.armedAt = performance.now(); return; }
    this.armedAt = -Infinity;
    this.playedShift = this.speakerShift()!;
    void speaker.play(PPS_ID, CLICK_RATE, this.playedShift, 1);
  }

  // ───── the clocks: each one's UTC less performance.now(), milliseconds ─────

  private satsLess(): number | null { return this.sats.utcMinusSteady(performance.now(), this.delay); }
  /** NTP: this computer's clock while the Tap says NTP keeps it, else the web time server. */
  private referenceLess(): number | null { return this.tap?.synced ? Date.now() - performance.now() : this.web.utcMinusSteady(); }
  /** Satellite time less the clock the speaker lines up with (performance.timeOrigin), seconds. */
  private speakerShift(): number | null { const satellitesLess = this.satsLess(); return satellitesLess === null ? null : (satellitesLess - performance.timeOrigin) / 1000; }

  /** If the wall clock jumped against the steady clock (a sleep, a set clock), start the estimates again. */
  private checkWall(): void {
    const wallLess = Date.now() - performance.now();
    if (Math.abs(wallLess - this.wallLess) > 250) { this.sats.forget(); this.web.forget(); this.asked = 0; this.askAfter = 0; }
    this.wallLess = wallLess;
  }

  /** Keeps the 1PPS on the satellite second. */
  private follow(): void {
    if (speaker.playing !== PPS_ID) return;
    this.checkWall();
    const shift = this.speakerShift();
    if (shift === null) { if (this.sats.status(performance.now()) === 'wait' && !this.sats.newest) speaker.stop(); return; }
    if (Math.abs(shift - this.playedShift) < 0.002) return;
    this.playedShift = shift;
    speaker.retune(CLICK_RATE, shift);
  }

  private async askTap(): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/ntp`, { cache: 'no-store' });
      const reply = response.ok ? await response.json() : null;
      const lead = (reply?.nrc_servers ?? []).find((server: { primary?: boolean }) => server.primary);
      this.tap = reply ? { synced: !!reply.synchronized, via: String(lead?.name ?? reply.status?.server_name ?? reply.status?.server ?? '') } : null;
    } catch { this.tap = null; }
  }

  /** Asks the web time server: eight times about a second apart, then every 15 seconds. Not while the Tap's NTP leads. */
  private async askWeb(): Promise<void> {
    this.checkWall();
    if (this.asking || this.tap?.synced || performance.now() < this.askAfter) return;
    this.asking = true;
    const url = `${WEB_TIME}&r=${Math.random().toString(36).slice(2, 9)}`;
    try {
      const out = performance.now();
      const response = await fetch(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(5000) });
      const body = await response.text(), back = performance.now();
      // the browser's own timing leaves the connection's set-up out (the server sends Timing-Allow-Origin)
      const timing = performance.getEntriesByName(url).at(-1) as PerformanceResourceTiming | undefined;
      const good = !!timing && timing.requestStart > 0 && timing.responseStart >= timing.requestStart;
      if (response.ok) this.web.take({ out: good ? timing!.requestStart : out, back: good ? timing!.responseStart : back, said: parseFloat(body) * 1000 });
      this.asked++;
    } catch { this.asked = 0; }
    this.askAfter = performance.now() + (this.asked < 8 ? 900 : 15000);
    this.asking = false;
  }

  // ───── the windows and the lamps, each frame while the bucket shows ─────

  /** Forgets what the windows show. Why: the face was drawn again. */
  fresh(): void { this.screens.clear(); }

  paint(root: Element): void {
    this.root = root;
    const face = root.querySelector('.tf-compare');
    if (!face || !isShown(face)) return;
    const now = performance.now(), satellites = this.satsLess(), reference = this.referenceLess(), state = this.sats.status(now);
    const held = state === 'lock' || state === 'hold';
    const armed = now - this.armedAt < ARM_MILLISECONDS, playing = speaker.playing === PPS_ID;
    const flash = satellites !== null && ((((now + satellites) % 1000) + 1000) % 1000) < FLASH_MILLISECONDS;
    const difference = satellites !== null && reference !== null ? satellites - reference : null;
    const referenceWord = this.tap?.synced ? 'NTP' : 'WEB';
    const fix = this.sats.newest;
    const blink = Math.floor(now / 380) % 2 === 0;

    let receiverLines: string[];
    if (armed) receiverLines = ['1PPS: SHARP CLICKS', 'TURN VOLUME DOWN', blink ? '1PPS OUT AGAIN' : ''];
    else if (this.top === 'net') {
      const connection = (navigator as Navigator & { connection?: { type?: string; effectiveType?: string } }).connection;
      receiverLines = [`NET ${navigator.onLine ? String(connection?.type ?? 'ONLINE').toUpperCase() : 'OFFLINE'}`, `CLASS ${connection?.effectiveType ? connection.effectiveType.toUpperCase() : '---'}`,
        this.tap?.synced ? 'REF TAP NTP' : this.web.halfTrip() === null ? 'REF ASKING' : `REF TRIP ${Math.round(this.web.halfTrip()! * 2)} ms`];
    } else if (this.top === 'fix') {
      receiverLines = [fix ? `ACCURACY ${Math.round(fix.metres)} m` : 'NO FIX YET', `SPREAD ${this.sats.spread() === null ? '---' : `${Math.round(this.sats.spread()!)} ms`}`, `NEEDS ${RUN_TO_LOCK} ON THE 0.1 s`];
    } else if (this.fault) receiverLines = ['GNSS FAULT', this.fault, 'RECEIVE: TRY AGAIN'];
    else if (state === 'off') receiverLines = ['GNSS OFF', 'PRESS RECEIVE', ''];
    else receiverLines = [`GNSS ${SAYS[state]}`, fix ? `ACCURACY ${Math.round(fix.metres)} m` : 'OPEN SKY HELPS', satellites !== null ? `UTC ${utcHms(now + satellites)}` : state === 'phone' ? 'NOT SATELLITE TIME' : `WAIT FOR ${RUN_TO_LOCK} FIXES`];
    const ink = themeInk(face);
    this.window(face, 'rx', receiverLines, armed ? 'yellow' : ink);

    const digits = String(this.delay).padStart(3, '0');
    const wall = Date.now() - now;
    const compareLines: Record<Page, () => string[]> = {
      versus: () => [`GNSS - ${referenceWord}`, difference !== null ? signedMilliseconds(difference) : reference === null ? 'NO REFERENCE' : 'NO GNSS LOCK'],
      phone: () => [`CLOCK-GNSS ${signedMilliseconds(satellites === null ? null : wall - satellites)}`, this.tap?.synced ? 'CLOCK KEPT BY NTP' : `CLOCK-WEB ${signedMilliseconds(reference === null ? null : wall - reference)}`],
      source: () => this.tap?.synced ? [this.tap.via.toUpperCase().slice(0, COLUMNS), 'NTP BY THE TAP'] : ['TIME.AKAMAI.COM', `WITHIN ${this.web.halfTrip() === null ? '--' : Math.ceil(this.web.halfTrip()!)} ms`],
      delay: () => [`DELAY ${[...digits].map((character, characterIndex) => (characterIndex === this.digit && Math.floor(now / 350) % 2 ? '_' : character)).join('')} ms`, `SPREAD ${this.sats.spread() === null ? '---' : `${Math.round(this.sats.spread()!)} ms`}`],
    };
    this.window(face, 'cmp', compareLines[this.page](), ink);

    this.lamp(face, 'fix', !!fix && state !== 'network' && state !== 'hold' && !this.fault);
    this.lamp(face, 'sat', state === 'lock');
    this.lamp(face, 'pps', flash);
    this.lamp(face, 'in', flash);
    this.lamp(face, 'net', navigator.onLine);
    this.lamp(face, 'fail', !held);
    this.lamp(face, 'lock', state === 'lock');
    this.lamp(face, 'ntp', reference !== null);
    this.lamp(face, 'sync', difference !== null);
    this.lamp(face, 'err', reference === null || (difference !== null && Math.abs(difference) > 1000));
    const out = face.querySelector<HTMLElement>('[data-tf-n2="pps"]');
    if (out) {
      out.classList.toggle('lit', playing);
      out.classList.toggle('armed', armed);
      if (out.getAttribute('aria-pressed') !== String(playing)) out.setAttribute('aria-pressed', String(playing));
    }
  }

  private window(face: Element, id: string, lines: string[], ink: Parameters<Screens['put']>[3]): void {
    face.querySelectorAll(`[data-tf-win="${id}"] .dm-name`).forEach((screen, lineIndex) => this.screens.put(screen, lines[lineIndex] ?? '', COLUMNS, ink));
  }
  private lamp(face: Element, id: string, on: boolean): void { face.querySelector(`[data-tf-lamp="${id}"]`)?.classList.toggle('lit', on); }
}
