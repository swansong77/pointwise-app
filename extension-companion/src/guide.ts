/**
 * Guided adding: PointWise shows the member each offer they ticked on the bank's own page, and the member presses the bank's
 * button. It is the way to add offers at banks where PointWise presses nothing (Chase, Capital One), and for single offers
 * that could not be added elsewhere. Nothing in this file clicks, submits or calls the bank.
 */
import type { AddRequest } from './cards-capture.js';

export type GuideMode = 'show' | 'look' | 'clear';

export interface GuideView {
  /** the offer is on the page */
  found: boolean;
  /** its block says it is on the card */
  added: boolean;
  /** the member clicked inside the marked block */
  touched: boolean;
  /** the page is open for another card */
  otherCard: boolean;
}

/**
 * Runs inside the page (every frame). `show` scrolls to the offer and draws a frame around it, `look` only looks, `clear`
 * takes the frame away. Self-contained, so it can be injected.
 */
export function pageGuideScript(r: AddRequest | null, mode: GuideMode): GuideView {
  const MARK = 'data-pointwise-offer';
  const none: GuideView = { found: false, added: false, touched: false, otherCard: false };
  const plain = (s: string) => s.toLowerCase().replace(/[\u2018\u2019\u0060]/g, "'").replace(/[\u00ae\u2122\u2120]/g, '').replace(/\s+/g, ' ').trim();
  const all: HTMLElement[] = [];
  const collect = (root: ParentNode) =>
    root.querySelectorAll('*').forEach((el) => {
      if (!(el instanceof HTMLElement) || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD|OPTION)$/.test(el.tagName)) return;
      all.push(el);
      if (el.shadowRoot) collect(el.shadowRoot);
    });
  if (document.body) collect(document.body);
  const marked = all.filter((e) => e.hasAttribute(MARK));
  const unmark = () =>
    marked.forEach((e) => {
      e.style.outline = e.getAttribute('data-pointwise-outline') ?? '';
      e.style.outlineOffset = '';
      for (const a of [MARK, 'data-pointwise-outline', 'data-pointwise-touched']) e.removeAttribute(a);
    });
  if (mode === 'clear' || !r) {
    unmark();
    return none;
  }
  const name = plain(r.merchantText);
  if (!name) return none;

  // the card the page is open for, when it says so
  if (r.cardLastFour) {
    const picked = Array.from(document.querySelectorAll('select, [aria-selected="true"]')).map((el) => (el instanceof HTMLSelectElement ? el.selectedOptions?.[0]?.textContent : el.textContent) ?? '').join(' ');
    const digits = (s: string) => [...s.matchAll(/(?:ending\s+in|\.{3}|\u2026|[\u2022*]{2,})\s*(\d{4,5})(?!\d)/g)].map((m) => m[1].slice(-4));
    const here = digits(picked).length ? digits(picked) : digits(document.body?.innerText || document.body?.textContent || '');
    if (here.length && !here.includes(r.cardLastFour.slice(-4))) return { ...none, otherCard: true };
  }

  const textOf = (e: HTMLElement) => plain((e.innerText || e.textContent || '') + (e.shadowRoot ? ` ${e.shadowRoot.textContent ?? ''}` : ''));
  const said = (line: string) => {
    const l = plain(line).replace(/^[^a-z0-9$]+/, '').replace(/^shop (?:now )?(?:at|with) (.+?)!?$/, '$1');
    return l === name || (l.startsWith(name) && /^(?:\s*[-\u2013\u2014:|,(]|\s*\$?\d)/.test(l.slice(name.length)));
  };
  const logo = (e: Element) => plain(e.getAttribute('alt') ?? '').replace(/\s*\b(?:merchant |brand |company )?(?:logo|image|icon)$/, '').trim() === name;
  const up = (e: HTMLElement): HTMLElement | null => {
    if (e.parentElement) return e.parentElement;
    const root = e.getRootNode();
    return root instanceof ShadowRoot && root.host instanceof HTMLElement ? root.host : null;
  };
  const visible = (e: HTMLElement) => {
    const b = e.getBoundingClientRect();
    return getComputedStyle(e).visibility !== 'hidden' && (b.width > 0 || b.height > 0 || !document.body.getBoundingClientRect().width);
  };
  const terms = plain(r.terms ?? '').replace(/^[^:]{0,120}:\s*/, (m) => (m.startsWith(name) ? '' : m));
  const has = (t: string) => {
    // "up to 5% back" must not be found in "up to 15% back"
    for (let i = t.indexOf(terms); i >= 0; i = t.indexOf(terms, i + 1)) if (!/[\d.,$]/.test(t[i - 1] ?? ' ') || !/^[\d$]/.test(terms)) return true;
    return false;
  };
  const rewards = (t: string) => (t.match(/\d\s*%|\$\s?\d|\d\s*x\s+(?:miles|points)|\d\s*(?:bonus )?(?:miles|points)\b/g) ?? []).length;

  // from the store's name outwards to the first block that also holds its terms
  const blocks: HTMLElement[] = [];
  for (const e of all) {
    const named = e.tagName === 'IMG' ? logo(e) : (e.textContent ?? '').length <= 400 && !Array.from(e.children).some((c) => said(c.textContent ?? '')) && said(e.textContent ?? '');
    if (!named) continue;
    let b: HTMLElement | null = e.tagName === 'IMG' ? up(e) : e;
    let own = 0;
    for (let i = 0; b && i < 8; i++, b = up(b)) {
      const t = textOf(b);
      if (own && rewards(t) > Math.max(own, rewards(`${name} ${terms}`))) break; // the next offer came in
      own ||= rewards(t);
      if (t.length > 700 || b === document.body) break;
      if (terms ? has(t) : i > 0 || e.tagName === 'BUTTON') {
        // its button and badge often stand beside the text: outwards while no other offer comes in
        for (let p = up(b); p && p !== document.body; p = up(p)) {
          const w = textOf(p);
          if (w.length > 700 || rewards(w) !== rewards(t) || p.querySelectorAll('img').length > Math.max(1, b.querySelectorAll('img').length)) break;
          b = p;
        }
        if (!blocks.includes(b) && visible(b)) blocks.push(b);
        break;
      }
    }
  }
  const isAdded = (b: HTMLElement) => {
    const inside: Element[] = [b, ...Array.from(b.querySelectorAll('*'))];
    if (b.shadowRoot) inside.push(...Array.from(b.shadowRoot.querySelectorAll('*')));
    if (inside.some((e) => e.tagName === 'MDS-ICON' && /check/i.test(e.getAttribute('type') ?? ''))) return true; // Chase's check mark
    return inside.some((e) =>
      [e.children.length ? '' : (e.textContent ?? ''), e.getAttribute('aria-label') ?? '', e.getAttribute('title') ?? '', e.getAttribute('alt') ?? '']
        .map(plain)
        .some((l) => l.length <= 80 && !/\b(?:not|be|get|to be|until|once|when|recently|newly|just)\s+(?:added|activated|enrolled|selected)\b/.test(l) && (/^[\u2713\u2714]?\s*(?:offer |deal )?(?:added|activated|enrolled|selected|saved)(?: to (?:your )?card)?[.!]?$/.test(l) || (l.includes(name) && /\b(?:added|activated|enrolled)\b/.test(l)))),
    );
  };
  // Chase opens the offer's own page after a press: its full terms stand under "Offer details", its badge right after them
  const leaves = all.filter((e) => !e.children.length && !e.shadowRoot && plain(e.textContent ?? '') && visible(e));
  const heading = leaves.findIndex((e) => plain(e.textContent ?? '') === 'offer details');
  if (heading >= 0) {
    const after = leaves.slice(heading + 1, heading + 9).map((e) => plain(e.textContent ?? ''));
    const reward = /\d+(?:\.\d+)?\s*%|\$\s?\d[\d,]*/.exec(terms)?.[0] ?? '';
    const own = after.findIndex((t) => ` ${t.replace(/[^a-z0-9]+/g, ' ')} `.includes(` ${name.replace(/[^a-z0-9]+/g, ' ').trim()} `) && t.includes(reward));
    if (own >= 0 && after.slice(own + 1).some((t) => /^[\u2713\u2714]?\s*(?:added|activated)(?: to (?:your )?card)?[.!]?$/.test(t))) {
      unmark();
      return { found: true, added: true, touched: false, otherCard: false };
    }
  }
  const target = blocks.find((b) => !isAdded(b)) ?? blocks[0];
  if (!target) {
    if (mode === 'show') unmark();
    return { ...none, touched: marked.some((e) => e.hasAttribute('data-pointwise-touched')) };
  }
  const view: GuideView = { found: true, added: isAdded(target), touched: false, otherCard: false };
  // the block that was shown says more than another offer of the same store
  const shown = mode === 'look' ? marked.find((e) => blocks.includes(e)) : undefined;
  if (shown) view.added = isAdded(shown);
  if (mode === 'show') {
    unmark();
    if (!view.added) {
      target.setAttribute(MARK, '');
      target.setAttribute('data-pointwise-outline', target.style.outline);
      target.style.outline = '4px solid #2563eb';
      target.style.outlineOffset = '3px';
      target.addEventListener('click', () => target.hasAttribute(MARK) && target.setAttribute('data-pointwise-touched', ''), { capture: true, once: true });
      target.scrollIntoView?.({ block: 'center' });
    }
  } else view.touched = marked.some((e) => e.hasAttribute('data-pointwise-touched'));
  return view;
}

/** Several frames looked: the one that has the offer speaks. */
export function joinViews(views: Array<GuideView | null | undefined>): GuideView {
  const v = views.filter((x): x is GuideView => !!x);
  return v.find((x) => x.found) ?? { found: false, added: false, touched: v.some((x) => x.touched), otherCard: v.some((x) => x.otherCard) };
}
