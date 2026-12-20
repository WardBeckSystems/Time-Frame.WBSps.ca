/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The small parts both faces are made of: escaping, lamps, the dot screens and the ink the theme gives them.
 *
 * The ink of the screens is the theme's (css/themes/<theme>.css sets --tf-ink-dots: red under `LEITCH` (Leitch Technology), amber under
 * McCurdy, green under Ward-Beck), read once for each theme. Why: the dot matrix is drawn in SVG (Scalable Vector Graphics) by setDotName, which
 * takes a colour name and not a CSS (Cascading Style Sheets) value.
 */

import { setDotName, type DotColour } from '../../src/views/xtm/lib/dot-name';

/** Escapes text for HTML (HyperText Markup Language). */
export const escapeHtml = (text: unknown): string =>
  String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** Two digits. */
export const two = (number: number): string => String(number).padStart(2, '0');

/** A lamp: `tone` green, red, yellow or blue; `id` names it for the paint (data-tf-lamp). */
export const lampHtml = (tone: 'green' | 'red' | 'yellow' | 'blue', on: boolean, id = ''): string =>
  `<i class="tf-lamp tf-${tone}${on ? ' lit' : ''}"${id ? ` data-tf-lamp="${id}"` : ''}></i>`;

/** A lamp with its legend under it. */
export const lampCell = (tone: 'green' | 'red' | 'yellow' | 'blue', on: boolean, legend: string, id = ''): string =>
  `<span class="tf-lampcell">${lampHtml(tone, on, id)}<small>${escapeHtml(legend)}</small></span>`;

/** A screen line of `cols` letters, named by `attr` (data-…). */
export const dotLine = (attribute: string, columns: number): string => `<span class="dm-name" ${attribute} style="--dm-cols:${columns}"></span>`;

const INKS: DotColour[] = ['red', 'green', 'blue', 'yellow', 'black'];
let inkFor = '';
let inkNow: DotColour = 'green';
/** The theme's ink for the screens. Why: the screens follow the theme (memory: views follow the theme). */
export function themeInk(element: Element): DotColour {
  const key = document.body.className;
  if (key !== inkFor) {
    inkFor = key;
    const ink = getComputedStyle(element).getPropertyValue('--tf-ink-dots').trim() as DotColour;
    inkNow = INKS.includes(ink) ? ink : 'green';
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
  put(element: Element | null, text: string, columns: number, ink: DotColour): void {
    if (!element) return;
    const key = `${ink}\u0000${text}`;
    if (this.last.get(element) === key) return;
    this.last.set(element, key);
    setDotName(element, text, columns, ink);
  }
}
