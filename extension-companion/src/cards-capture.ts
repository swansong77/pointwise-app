/**
 * Pure helpers and page scripts for the PointWise Cards extension (the pure parts are unit-tested in Node:
 * backend/test/unit/card-extension/cards-extension.spec.ts).
 *
 * What the extension does, and does not do:
 *  - it runs only when the member clicks, in the bank tab they signed in to themselves; never on a timer;
 *  - only on a bank's own https domains (the issuer catalog, issuers.generated.ts);
 *  - it reads the page's visible text, never form fields, cookies, storage or passwords; it never signs in or types;
 *  - a statement is the file the member downloads (fetched again from their tab), a statement link the member
 *    confirms (only for banks whose terms do not forbid scripts), or a file the member drops in;
 *  - everything goes to the member's OWN PointWise server with a revocable token; the server parses and discards it;
 *  - adding offers presses the issuer's own Add buttons on the open page, only for offers the member approved in
 *    PointWise, only on their click. Page selectors are text heuristics, unverified against the real sites.
 */
import { hostMatches } from './common/net.js';
export { esc, hostMatches, isPlainHttp, normalizeServer, sha256Hex, tokenLooksValid } from './common/net.js';

export const MAX_TEXT = 60_000;
export const MIN_TEXT = 10;

export type IssuerCategory = 'BANK' | 'CREDIT_UNION' | 'CARD_COMPANY' | 'FINTECH';
export const CATEGORIES: IssuerCategory[] = ['BANK', 'CREDIT_UNION', 'CARD_COMPANY', 'FINTECH'];
export const CATEGORY_LABEL: Record<IssuerCategory, string> = { BANK: 'Banks', CREDIT_UNION: 'Credit unions', CARD_COMPANY: 'Card companies', FINTECH: 'Fintech' };

export interface IssuerInfo {
  code: string;
  name: string;
  category: IssuerCategory;
  domains: string[];
  aliases?: string[];
  creditsUrl: string | null;
  offersUrl: string | null;
  statementsUrl: string | null;
  termsNote: string;
  /** may "Import latest statement" look for the newest statement link on the open page (false: Chase, manual-only banks) */
  scripted: boolean;
  /** TRACKER: the bank has a credit-progress page (Amex); NONE: credits are entered as a checklist instead */
  creditTracker?: 'TRACKER' | 'NONE';
}

/** The issuer whose own site the page is on (the longest matching domain), or null. */
export function issuerForHost(host: string, issuers: IssuerInfo[]): IssuerInfo | null {
  let best: { i: IssuerInfo; len: number } | null = null;
  for (const i of issuers) for (const d of i.domains) if (hostMatches(host, [d]) && (!best || d.length > best.len)) best = { i, len: d.length };
  return best?.i ?? null;
}

export type PageCheck = { ok: true; issuer: IssuerInfo; host: string } | { ok: false; reason: string };

/** Decides whether this tab may be read: an https page on a bank's own site. */
export function checkPage(url: string | undefined, issuers: IssuerInfo[]): PageCheck {
  let u: URL;
  try {
    u = new URL(url ?? '');
  } catch {
    return { ok: false, reason: 'Open your bank’s website in this tab.' };
  }
  if (u.protocol !== 'https:') return { ok: false, reason: 'Only secure (https) bank pages can be read.' };
  const issuer = issuerForHost(u.hostname, issuers);
  if (!issuer) return { ok: false, reason: `PointWise does not know ${u.hostname} as a bank site. You can still drop a statement file you downloaded.` };
  return { ok: true, issuer, host: u.hostname };
}

/** Collapses whitespace and cuts the text to what the server accepts. */
export function trimText(text: string): string {
  return text.replace(/ /g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, MAX_TEXT);
}

/** A card's last digits for display and payloads: 4, or 5 for Amex, never more. */
export const lastDigits = (s: string | null | undefined) => (s ? s.replace(/\D/g, '').slice(-5) || null : null);

/** What one frame of the page gave: its visible text (one element per line) and counts of what was read. */
export interface PageRead {
  text: string;
  host: string;
  /** the page's path, no query string or fragment */
  path: string;
  shadowRoots: number;
  /** collapsed sections (closed accordion panels) read */
  collapsed: number;
}

/**
 * Runs inside the page (each frame): its visible text, one element per line, the way it renders. Unlike innerText it
 * also reads open shadow roots (web components) and the panels of collapsed accordions (a closed <details>, or an
 * element whose toggle says aria-expanded="false"), since banks fold credits and offers away. Anything else that is
 * hidden is skipped. Never reads form fields, passwords, scripts or frames' contents (each frame reads itself).
 * Self-contained, so it can be injected.
 */
export function pageTextScript(): PageRead {
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'INPUT', 'TEXTAREA', 'OPTION', 'IFRAME', 'FRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'CANVAS', 'SVG', 'IMG', 'VIDEO', 'AUDIO', 'HEAD', 'META', 'LINK']);
  const BLOCK = new Set(['ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'BR', 'DD', 'DETAILS', 'DIALOG', 'DIV', 'DL', 'DT', 'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'SUMMARY', 'TABLE', 'TBODY', 'THEAD', 'TFOOT', 'TR', 'TD', 'TH', 'UL', 'BUTTON', 'LABEL']);
  const controlled = new Set<string>();
  document.querySelectorAll('[aria-expanded="false"][aria-controls]').forEach((t) => (t.getAttribute('aria-controls') ?? '').split(/\s+/).forEach((id) => id && controlled.add(id)));
  const parts: string[] = [];
  let shadowRoots = 0;
  let collapsed = 0;
  const nl = () => {
    if (parts.length && parts[parts.length - 1] !== '\n') parts.push('\n');
  };
  // Capital One's offers show the store as a logo only: its description is the name. Elsewhere pictures say nothing new.
  const logos = /(^|\.)capitaloneoffers\.com$/i.test(location.hostname);
  const walk = (node: Node, folded: boolean): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.nodeValue ?? '';
      if (t.trim()) parts.push(t.replace(/\s+/g, ' '));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
    const el = node as Element;
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (logos && el.tagName === 'IMG') {
        const name = (el.getAttribute('alt') ?? '').replace(/\s+/g, ' ').replace(/\s*\b(?:merchant |brand |company )?(?:logo|image|icon)\b\s*$/i, '').trim();
        if (name.length >= 2 && name.length <= 60) {
          nl();
          parts.push(name);
          nl();
        }
        return;
      }
      if (SKIP.has(el.tagName.toUpperCase()) || el.getAttribute('type') === 'password' || (el as HTMLElement).isContentEditable) return;
      // an account picker shows the chosen card: read that option's label, never the other options
      if (el.tagName.toUpperCase() === 'SELECT') {
        const chosen = (el as HTMLSelectElement).selectedOptions?.[0]?.textContent?.trim();
        if (chosen) {
          nl();
          parts.push(chosen.replace(/\s+/g, ' '));
          nl();
        }
        return;
      }
      let inFold = folded;
      if (!folded) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') {
          // a closed accordion's panel is read; anything else hidden is not
          const fold = (el.id && controlled.has(el.id)) || (el.parentElement?.tagName === 'DETAILS' && !(el.parentElement as HTMLDetailsElement).open && el.tagName !== 'SUMMARY');
          if (!fold) return;
          collapsed++;
          inFold = true;
        }
      }
      const display = inFold ? '' : getComputedStyle(el).display;
      const block = BLOCK.has(el.tagName.toUpperCase()) || /^(block|flex|grid|list-item|table|table-row|table-cell)$/.test(display);
      // "$0" "Earned" "Dec" laid out as separate boxes read as separate words, not "$0EarnedDec"
      const boxed = !block && /^inline-/.test(display);
      if (block) nl();
      else if (boxed) parts.push(' ');
      const root = (el as HTMLElement).shadowRoot;
      if (root) {
        shadowRoots++;
        root.childNodes.forEach((c) => walk(c, inFold));
      } else if (el.tagName === 'SLOT') {
        const assigned = (el as HTMLSlotElement).assignedNodes({ flatten: true });
        (assigned.length ? assigned : Array.from(el.childNodes)).forEach((c) => walk(c, inFold));
      } else el.childNodes.forEach((c) => walk(c, inFold));
      if (block) nl();
      else if (boxed) parts.push(' ');
      return;
    }
    el.childNodes.forEach((c) => walk(c, folded));
  };
  walk(document.body, false);
  const text = parts
    .join('')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  return { text, host: location.hostname, path: location.pathname.slice(0, 200), shadowRoots, collapsed };
}

/** Joins what each frame read: frames on the bank's own domains only, the top frame first; counts for the server. */
export function joinFrames(reads: Array<PageRead | undefined>, domains: string[]): { text: string; path: string; facts: { frames: number; shadowRoots: number; collapsed: number; textLength: number } } {
  const ok = reads.filter((r): r is PageRead => !!r && typeof r.text === 'string' && hostMatches(r.host, domains));
  const text = ok.map((r) => r.text).filter(Boolean).join('\n');
  return { text, path: ok[0]?.path ?? '', facts: { frames: ok.length, shadowRoots: ok.reduce((n, r) => n + r.shadowRoots, 0), collapsed: ok.reduce((n, r) => n + r.collapsed, 0), textLength: text.length } };
}

export interface LinkCandidate {
  href: string;
  label: string;
}

/**
 * Runs inside the page: the links on it that look like statements (text, title or address says statement, eStatement,
 * download, PDF, OFX or QFX). Reads link text and addresses only; clicks nothing. Self-contained, so it can be injected.
 */
export function statementLinksScript(): LinkCandidate[] {
  const out: LinkCandidate[] = [];
  const seen = new Set<string>();
  const re = /statement|e-?statement|download|\.pdf|\.ofx|\.qfx|\.csv|quicken|activity export/i;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]'))) {
    const href = a.href;
    if (!/^https:\/\//i.test(href) || seen.has(href)) continue;
    const label = [a.innerText || a.textContent || '', a.title || '', a.getAttribute('aria-label') || ''].join(' ').replace(/\s+/g, ' ').trim().slice(0, 160);
    // the row around a bare "Download" link usually holds the statement's date
    const rowEl = a.closest('tr,li,[role=row]') as HTMLElement | null;
    const row = rowEl ? (rowEl.innerText || rowEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160) : '';
    if (!re.test(`${label} ${href}`)) continue;
    seen.add(href);
    // a link without a year ("Download", "View PDF") takes its row's text, which holds the statement date
    out.push({ href, label: row && !/\d{4}/.test(label) ? row : label });
    if (out.length >= 60) break;
  }
  return out;
}

export interface FetchedFile {
  ok: boolean;
  status?: number;
  base64?: string;
  mime?: string;
  name?: string;
  size?: number;
  message?: string;
}

/**
 * Runs inside the bank's page: fetches one statement file the member chose or just downloaded, with the page's own
 * signed-in session (same site only), and hands back its bytes. Up to 10 MB. Self-contained, so it can be injected.
 */
export async function fetchFileScript(url: string, maxBytes: number): Promise<FetchedFile> {
  try {
    const r = await fetch(url, { credentials: 'include', cache: 'no-store' });
    if (!r.ok) return { ok: false, status: r.status, message: `The bank answered ${r.status}.` };
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.byteLength > maxBytes) return { ok: false, message: 'The file is larger than 10 MB.' };
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const cd = r.headers.get('content-disposition') ?? '';
    const name = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(cd)?.[1] ?? '';
    return { ok: true, base64: btoa(bin), mime: (r.headers.get('content-type') ?? '').split(';')[0].trim(), name: decodeURIComponent(name), size: buf.byteLength };
  } catch {
    return { ok: false, message: 'The file could not be fetched from this page (it may come from another site, or only once).' };
  }
}

export interface AddRequest {
  externalId: string;
  cardKey: string;
  merchantText: string;
  cardLastFour?: string | null;
  /** the offer's terms: tells two offers of one store apart */
  terms?: string | null;
  /** when checking: the terms were needed to find it, so another offer of the store doesn't count */
  byTerms?: boolean;
}

export interface AddResult {
  externalId: string;
  cardKey: string;
  outcome: 'SUCCESS' | 'FAILURE' | 'ALREADY_ADDED';
  message?: string;
  byTerms?: boolean;
  /** nothing to add: the offer is on the page, but its button opens the store (Capital One) */
  opensStore?: boolean;
}

/**
 * Runs inside the page (every frame): for each approved offer, verifies the active card matches `cardLastFour` when
 * specified, finds the offer block (including open shadow roots and multi-issuer button labels) and clicks Add/Enroll/Activate/Select.
 * Never touches anything else. Self-contained, so it can be injected.
 *
 * With `check` it presses nothing: FAILURE means the offer's Add button is still there, so the bank did not take the click.
 */
export function pageAddScript(requests: AddRequest[], check = false): AddResult[] {
  // the page may write "Macy’s®" where the captured name has "Macy's"
  const plain = (s: string) => s.toLowerCase().replace(/[\u2018\u2019\u0060]/g, "'").replace(/[\u00ae\u2122\u2120]/g, '').replace(/\s+/g, ' ').trim();
  const rewards = (t: string) => (t.match(/\d\s*%|\$\s?\d|\d\s*x\s+(?:miles|points)|\d\s*(?:bonus )?(?:miles|points)\b/g) ?? []).length;
  const results: AddResult[] = [];
  const buttons: HTMLElement[] = [];
  const collectButtons = (root: Document | ShadowRoot | Element) => {
    root.querySelectorAll('button, [role="button"], a, mds-icon').forEach((el) => {
      if (el instanceof HTMLElement) buttons.push(el);
    });
    root.querySelectorAll('*').forEach((el) => {
      const sr = (el as HTMLElement).shadowRoot;
      if (sr) collectButtons(sr);
    });
  };
  collectButtons(document);

  // "Uber" must not press "Uber Eats", nor "HP" "HP.com": a line of the block is the store's name, alone or followed by its terms
  const names = (block: HTMLElement, name: string) => {
    const said = (line: string) => {
      const l = plain(line).replace(/^[^a-z0-9$]+/, '');
      if (l === name || l.endsWith(` at ${name}`)) return true;
      // the button may name the store itself: "Add Nordstrom offer", "Add to card for Nordstrom"
      if (l.replace(/^(?:add|enroll|activate|select)(?: to card)?(?: (?:the )?(?:offer|deal))?(?: in| for| from)? /, '').replace(/ (?:offer|deal|to card|offer to card)$/, '') === name) return true;
      return l.startsWith(name) && /^(?:$|\s*[-\u2013\u2014:|,(]|\s*\$?\d)/.test(l.slice(name.length));
    };
    return (block.innerText || '').split('\n').some(said) || said(block.textContent || '') || Array.from(block.querySelectorAll('*')).some((e) => said(e.textContent || ''));
  };
  // Chase draws its + and its check mark as an icon element without words
  const icon = (b: HTMLElement) => (b.tagName === 'MDS-ICON' ? (/add|plus/i.test(b.getAttribute('type') ?? '') ? 'add' : /check/i.test(b.getAttribute('type') ?? '') ? 'added' : 'icon') : '');
  const label = (b: HTMLElement) =>
    icon(b) || ([b.innerText || b.textContent || '', b.getAttribute('aria-label') || '', b.getAttribute('title') || '']
      .map((s) => s.replace(/\s+/g, ' ').trim().toLowerCase())
      .find(Boolean) ?? '');
  const isAddedLabel = (l: string) => /\b(added|enrolled|activated|selected|saved)\b/.test(l) || /^✓/.test(l);
  const isActionLabel = (l: string, merchantLower: string) => {
    if (/^(?:get|shop|view|see)\b/.test(l)) return false; // opens the store or the details
    if (isAddedLabel(l)) return true;
    if (l === '+' || l === 'add +' || /^(add|add to card|add offer|enroll|activate|select)(\b|$)/.test(l)) return true;
    return /^(add|enroll|activate|select)\b/.test(l) && (!merchantLower || l.includes(merchantLower) || l.includes('offer') || l.includes('deal') || l.includes('card'));
  };
  // the + icon inside a button that already says Add is the same button
  const acts = (b: HTMLElement, name: string) => {
    if (!isActionLabel(label(b), name)) return false;
    if (b.tagName !== 'MDS-ICON') return true;
    const around = b.parentElement?.closest<HTMLElement>('button, [role="button"], a');
    return !around || !isActionLabel(label(around), name);
  };
  const hostOrParent = (el: HTMLElement): HTMLElement | null => {
    if (el.parentElement) return el.parentElement;
    const root = el.getRootNode();
    return root && 'host' in root && (root as ShadowRoot).host instanceof HTMLElement ? ((root as ShadowRoot).host as HTMLElement) : null;
  };
  // Capital One: most offers have no Add button. The store is opened from the offer each time, and that is not done for the member
  const opensStore = (name: string) =>
    /(^|\.)capitalone(?:offers)?\.com$/i.test(location.hostname) &&
    (Array.from(document.querySelectorAll('img')).some((i) => plain(i.alt).replace(/\s*\b(?:merchant |brand |company )?(?:logo|image|icon)$/, '').trim() === name) || (document.body ? names(document.body, name) : false));
  // Best-effort active card detection in this frame (dropdown or selected card header)
  const activeDigits: string[] = [];
  const selText = Array.from(document.querySelectorAll('select, [aria-selected="true"], [class*="selected-card" i], [data-testid*="selected-card" i]'))
    .map((el) => (el instanceof HTMLSelectElement ? el.selectedOptions?.[0]?.textContent : el.textContent) ?? '')
    .join(' ');
  const tailRe = /(?:ending\s+in|\.\.\.|…|\*{2,4}|[-xX•])\s*(\d{4,5})\b/g;
  for (const m of selText.matchAll(tailRe)) activeDigits.push(m[1]);
  // no such element: the masked card numbers in the page's text ("Platinum Card ••••31009"), so offers read for one card are never added to another
  if (!activeDigits.length) for (const m of (document.body?.innerText || document.body?.textContent || '').matchAll(/(?:ending\s+in|\.{3}|\u2026|[\u2022*]{2,})\s*(\d{4,5})(?!\d)/g)) activeDigits.push(m[1]);
  const digitMatches = (a: string, b: string) => {
    const ca = a.replace(/\D/g, '');
    const cb = b.replace(/\D/g, '');
    if (!ca || !cb) return false;
    if (ca.length >= 5 && cb.length >= 5) return ca.slice(-5) === cb.slice(-5);
    return ca.slice(-4) === cb.slice(-4);
  };

  for (const r of requests) {
    const base = { externalId: r.externalId, cardKey: r.cardKey };
    if (r.cardLastFour && activeDigits.length && !activeDigits.some((d) => digitMatches(d, r.cardLastFour!))) {
      results.push({ ...base, outcome: 'FAILURE', message: `Switch to card …${r.cardLastFour} before adding this offer.` });
      continue;
    }
    const name = plain(r.merchantText);
    if (!name) {
      results.push({ ...base, outcome: 'FAILURE', message: 'No merchant name to look for.' });
      continue;
    }
    // A button belongs to the offer when the smallest block around it that names the merchant holds only that one action button
    const said = new Map<HTMLElement, string>();
    let candidates = buttons.filter((b) => {
      if (!acts(b, name)) return false;
      let block: HTMLElement | null = b;
      let own = 0; // rewards in the button's own offer: a block with more of them holds a neighbour too
      for (let depth = 0; depth < 8 && block !== null; depth++) {
        const pics = /(^|\.)capitaloneoffers\.com$/i.test(location.hostname) ? Array.from(block.querySelectorAll('img')).map((x) => x.alt.replace(/\s*\b(?:merchant |brand |company )?(?:logo|image|icon)\b\s*$/i, '')) : [];
        const t = plain([...pics, block.innerText || block.textContent || ''].join(' '));
        if (own && rewards(t) > Math.max(own, rewards(plain(`${r.merchantText} ${r.terms ?? ''}`)))) return false;
        own ||= rewards(t);
        if (t.includes(name)) {
          if (t.length >= 1500) return false;
          if (!pics.some((x) => plain(x) === name) && !names(block, name)) return false;
          const found: HTMLElement = block;
          const inside = buttons.filter((x) => acts(x, name) && (found.contains(x) || x.getRootNode() === found.shadowRoot));
          if (inside.length === 1) said.set(b, t);
          return inside.length === 1;
        }
        block = hostOrParent(block);
      }
      return false;
    });
    const terms = plain(r.terms ?? '').replace(/^[^:]{0,120}:\s*/, (m) => (m.startsWith(name) ? '' : m));
    let byTerms = false;
    if (terms.length >= 4 && (r.byTerms || (!check && candidates.length > 1))) {
      candidates = candidates.filter((b) => said.get(b)?.includes(terms));
      byTerms = true;
    }
    if (check) {
      const still = candidates.some((b) => !isAddedLabel(label(b)) && !(b as HTMLButtonElement).disabled);
      results.push(still ? { ...base, outcome: 'FAILURE', message: 'The bank did not confirm it. Look at the offer on the page.' } : { ...base, outcome: 'SUCCESS' });
    } else if (candidates.length === 0 && opensStore(name)) results.push({ ...base, outcome: 'FAILURE', opensStore: true, message: 'Nothing to add: open the store from this offer when you shop.' });
    else if (candidates.length === 0) results.push({ ...base, outcome: 'FAILURE', message: 'The offer was not found on this page. Open the full offers list, or scroll until it shows, and try again.' });
    else if (candidates.length > 1) results.push({ ...base, outcome: 'FAILURE', message: 'More than one match; add this one yourself.' });
    else if (isAddedLabel(label(candidates[0]))) results.push({ ...base, outcome: 'ALREADY_ADDED' });
    else {
      candidates[0].click();
      results.push({ ...base, outcome: 'SUCCESS', ...(byTerms ? { byTerms } : {}) });
    }
  }
  return results;
}
