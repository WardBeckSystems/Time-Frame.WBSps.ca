/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The small parts both faces are made of: escaping, lamps, the dot screens and the ink the theme gives them.
 *
 * The ink of the screens is the theme's (css/themes/<theme>.css sets --tf-ink-dots: red under LEITCH, amber under
 * McCurdy, green under Ward-Beck), read once for each theme. Why: the dot matrix is drawn in SVG by setDotName, which
 * takes a colour name and not a CSS value.
 */

import { setDotName, type DotColour } from '../../src/views/xtm/lib/dot-name';

/** Escapes text for HTML. */
export const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Two digits. */
export const two = (n: number): string => String(n).padStart(2, '0');

/** A lamp: `tone` green, red, yellow or blue; `id` names it for the paint (data-tf-lamp). */
export const lampHtml = (tone: 'green' | 'red' | 'yellow' | 'blue', on: boolean, id = ''): string =>
  `<i class="tf-lamp tf-${tone}${on ? ' lit' : ''}"${id ? ` data-tf-lamp="${id}"` : ''}></i>`;

/** A lamp with its legend under it. */
export const lampCell = (tone: 'green' | 'red' | 'yellow' | 'blue', on: boolean, legend: string, id = ''): string =>
  `<span class="tf-lampcell">${lampHtml(tone, on, id)}<small>${esc(legend)}</small></span>`;

/** A screen line of `cols` letters, named by `attr` (data-…). */
export const dotLine = (attr: string, cols: number): string => `<span class="dm-name" ${attr} style="--dm-cols:${cols}"></span>`;

const INKS: DotColour[] = ['red', 'green', 'blue', 'yellow', 'black'];
let inkFor = '';
let inkNow: DotColour = 'green';
/** The theme's ink for the screens. Why: the screens follow the theme (memory: views follow the theme). */
export function themeInk(el: Element): DotColour {
  const key = document.body.className;
  if (key !== inkFor) {
    inkFor = key;
    const v = getComputedStyle(el).getPropertyValue('--tf-ink-dots').trim() as DotColour;
    inkNow = INKS.includes(v) ? v : 'green';
  }
  return inkNow;
}

/**
 * Writes the screens, each only when its text or ink moved. Why: a screen is an SVG of dots, and the faces paint
 * every frame while they show.
 */
export class Screens {
  private last = new WeakMap<Element, string>();
  /** Forgets what was written. Why: a new drawing of the face has new, empty screens. */
  clear(): void { this.last = new WeakMap(); }
  put(el: Element | null, text: string, cols: number, ink: DotColour): void {
    if (!el) return;
    const key = `${ink}\u0000${text}`;
    if (this.last.get(el) === key) return;
    this.last.set(el, key);
    setDotName(el, text, cols, ink);
  }
}
