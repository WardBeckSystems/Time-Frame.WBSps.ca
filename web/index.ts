/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TIME FRAME buckets (TIMING ▸ TIME FRAME, #timeframe). User, 2026-12-17: a time code frame and a
 * GNSS (Global Navigation Satellite System) / NTP (Network Time Protocol) compare in the TIMING group, "in the leitch styling and ward beck styling", "and the mccurdy styling", rebuilt as
 * its own module "that talks to the core" (the Audio Tap). Each theme its own brand top left (--mod-brand).
 *
 *   bucket 1   M752F TIME CODE FRAME (10)   frame.ts     front panel; PTP-RX 1-4, NTP 1/2, CHANGEOVER, WATCH, TCG (Time Code Generator) 1-8
 *   bucket 2   M752N GNSS / NTP COMPARE (5) compare.ts   the phone's GNSS time and 1PPS against NTP
 *
 * The Tap it talks to: GET/POST /api/ltc (the generators and the readers, LTC.WBSps.ca ltc.ts), GET /api/ntp, GET
 * /api/aoip/multicast (.ptp). Every poll runs only while the bucket shows ("lazy off screen").
 * The look: time-frame.css on the theme's plate and inks; each theme's own touches in css/themes/<theme>.css.
 */

import { patchRack } from '../../src/modules/rack-patch';
import { shownFrames, drawWhenShown, ShownTimer } from '../../src/modules/visible-loop';
import { registerApiHover } from '../../src/app/api-hover';
import { racks } from '../../src/audio/engine/racks';
import { ltc } from '../../SUB MODULE - LTC.WBSps.ca/web/ltc';
import { speaker } from '../../SUB MODULE - LTC.WBSps.ca/web/ltc-speaker';
import { FrameFace } from './frame';
import { CompareFace } from './compare';

export class TimeFrameView {
  private frame = new FrameFace();
  private compare = new CompareFace();
  private queued = false;

  constructor(private stage: HTMLElement) {}

  /** Draws the buckets and starts their polls and frame loop. Why: the XTM (Ward-Beck XTM console) calls it once. */
  build(): this {
    const redraw = drawWhenShown(this.stage, () => this.render());
    this.frame.changed = () => this.soon();
    ltc.onChange(redraw);
    ltc.watch(this.stage);
    racks.onChange(redraw); // the flows the WATCH readers offer
    racks.watch(this.stage);
    speaker.onChange(() => this.soon());
    new ShownTimer(10000, () => void this.frame.readNtp()).watch(this.stage);
    new ShownTimer(2000, () => void this.frame.readPtp()).watch(this.stage);
    this.compare.start(this.stage);
    this.stage.addEventListener('change', (changeEvent) => {
      const readerSelect = (changeEvent.target as HTMLElement).closest<HTMLSelectElement>('.tf-frame select[data-ltc-rx]');
      if (readerSelect) void ltc.setReader(readerSelect.value, +(readerSelect.dataset.ltcRx || 0));
    });
    this.stage.addEventListener('click', (clickEvent) => {
      const target = clickEvent.target as Element;
      if (this.frame.touch(target)) return;
      this.compare.touch(target);
    });
    registerApiHover((element) => (this.stage.contains(element) ? this.frame.apiOf(element) : null));
    this.render();
    shownFrames(this.stage, () => this.paint());
    return this;
  }

  /** Draws again once, on the next frame. Why: a key press and a poll often land together. */
  private soon(): void {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => { this.queued = false; this.render(); });
  }

  /** Draws both buckets (only what changed: patchRack). */
  private render(): void {
    if (patchRack(this.stage, `<div class="wbs-bay tf-bay">${this.frame.html()}${this.compare.html()}</div>`)) {
      this.frame.fresh();
      this.compare.fresh();
    }
    this.paint();
  }

  private paint(): void {
    this.frame.paint(this.stage);
    this.compare.paint(this.stage);
  }
}
