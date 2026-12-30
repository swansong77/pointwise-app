/**
 * An issuer's offers page (the visible text the Cards extension reads on the member's click) → merchant offers.
 * Pure, rule-based, no AI. Pasted and emailed offers (one per line) keep using offer-import.ts parseOfferText; this
 * reads a page, where one offer spans several lines:
 *
 *   American Express:  [NEW] · "Nordstrom - Special Amex Offer" · "Spend $200 or more, earn $50 back" · "Expires 12/31/26"
 *                      "Added to Card (20)": "Ooma - Internet Phone Service" · "Expires 12/11/26" (no terms shown)
 *   other banks:       merchant · terms (· expiry), or terms first then the merchant, or "Merchant: terms" on one line
 *
 * Whether an offer is already on the card comes from the section it is under ("Added to Card", "Enrolled",
 * "Activated", "Selected"…) or an "Added" badge in its block. Cross-sell banners for the bank's own products (a new
 * card, checking, savings, loans, "Add an Additional Card Member") are dropped and counted.
 */
import { pageHintsFor, type PageHints } from './issuer-page-hints';
import { parseOfferDate, parseOfferLine, type ParsedOffer } from './offer-import';
import { headerOf, isNoise, maskLine, pageLines, sectionKind } from './page-blocks';

export interface PageOffer extends ParsedOffer {
  /** on the card already (its section or badge says so) */
  enrolled: boolean;
  section: string | null;
  /** "up to 10 times (total of $200)" */
  maxRedemptions: number | null;
  maxTotalCents: number | null;
  /** false when the page showed only the merchant and expiry (collapsed "Added to Card" items) */
  termsShown: boolean;
  /** masked raw offer terms text preserved for display & review */
  terms: string | null;
}

/** An offer's own page (Chase opens it after a press): its full terms, and whether the page says it is on the card. */
export interface OwnPageOffer {
  terms: string;
  enrolled: boolean;
}

/**
 * Which stored offer an own page is about: the one whose store the terms name and whose reward they repeat. The longest
 * name wins ("Uber Eats" over "Uber"); of two rows of one store, the one listed last. Null when none or unclear.
 */
export function matchOwnPage<T extends { merchantText: string; terms?: string | null; title: string; lastSeenAt: Date }>(own: OwnPageOffer, stored: T[]): T | null {
  const words = (s: string) => ` ${s.toLowerCase().replace(/['\u2019\u00ae\u2122\u2120]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const reward = (s: string) => /\d+(?:\.\d+)?\s*%|\$\s?\d[\d,]*(?:\.\d{2})?/.exec(s)?.[0].replace(/[\s,]|\.00$/g, '') ?? null;
  const text = words(own.terms);
  const rewardThere = reward(own.terms);
  const hits = stored.filter((o) => words(o.merchantText).trim().length >= 2 && text.includes(words(o.merchantText)) && !!rewardThere && reward(o.terms ?? o.title) === rewardThere);
  const longest = Math.max(0, ...hits.map((o) => words(o.merchantText).length));
  const best = hits.filter((o) => words(o.merchantText).length === longest);
  if (new Set(best.map((o) => words(o.merchantText))).size > 1) return null;
  return best.sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime())[0] ?? null;
}

export interface OfferDiagnostics {
  textLength: number;
  lines: number;
  sections: string[];
  /** offer-shaped groups of lines seen */
  blocks: number;
  /** the bank's own product banners dropped */
  crossSells: number;
  /** terms that did not end up in an offer (masked, at most 5) */
  unread: string[];
  /** looks like a benefits/credits page rather than offers */
  creditsPage: boolean;
}

const EXPIRY = /^(?:expires?|exp\.?|ends?|offer ends|valid (?:through|thru|until)|use by|enroll by)\b[:\s]*(.*)$/i;
/** "4d left", "12 days left" (Chase) */
const DAYS_LEFT = /^(\d{1,3}\s*d(?:ays?)?\s+left)$/i;
const ADDED_BADGE = /^[✓✔]?\s*(added|added to card|enrolled|activated|selected|saved to card)\s*[✓✔]?$/i;
const TERMS = [
  /\b(spend|earn|get|receive|save|enjoy)\b[^.]*?(\$\s?\d|\d+(?:\.\d+)?\s*%|\d[\d,]*\s*(?:bonus\s+)?(?:points|miles|pts)\b)/i,
  /\d+(?:\.\d+)?\s*%\s*(?:back|cash ?back|off)\b/i,
  /\$\s?\d[\d,]*(?:\.\d{2})?\s*(?:back|off|cash ?back|statement credit)\b/i,
  // Capital One: "Up to 8X miles", "5,000 miles"
  /^(?:up to\s+)?(?:\d{1,3}(?:\.\d+)?\s*x|\d[\d,]*)\s*(?:bonus\s+)?(?:points|pts|miles)(?:\s+back)?$/i,
];
const isTerms = (l: string) => TERMS.some((r) => r.test(l));
/** the bank's own products, not a merchant offer */
const PRODUCT = /\b(card ?members?|additional card|credit card|charge card|(?:plus|gold|platinum|green|blue|cash|business|rewards|travel)\s+card|checking|savings|loans?|line of credit|pre-?approved|welcome offer|apply (?:now|today)|annual fee|refer a friend|travel more confidently|insurance|mortgage|personal loan|virtual cards?|refer (?:friends|and earn))\b/i;
/** a label, never a store */
const NOT_A_STORE = /^(?:(?:special |bonus |new |limited[- ]time )?(?:bonus|offers?|deals?|rewards?)|cash ?back|statement credit)$/i;
/** "Etsy8% cash back": the store and its terms in one element, with no space between them */
const GLUED = /^(.*?[a-z.&!)+])(\$\s?\d[\d,]*(?:\.\d{2})?|\d{1,3}(?:\.\d+)?%)(\s*(?:cash ?back|back|off)\b.*)$/i;
/** where an offer counts ("Use in-store only", "Use only at 12 Example Road"): part of its terms, never the store */
const WHERE = /^(?:use|valid|redeem(?:able)?|good|available)\s+(?:only\s+)?(?:in[- ]?stores?|online|at|in[- ]person|in[- ]app)\b/i;
const TAGLINE = /^(?:watch|get|enjoy|save|shop|discover|explore|try|stream|find|book|learn|treat|make|premium|quality|great|fresh)\b/i;

/** Something stored as an offer that is the bank's own banner or a page button. Readings before 2.1.0 kept a few. */
export const isBankBanner = (merchant: string, title: string): boolean => PRODUCT.test(`${merchant} ${title}`) || NOT_A_STORE.test(merchant.trim()) || isNoise(merchant, pageHintsFor(null));
const POINTS_ONLY = /\b\d[\d,]*\s*(?:bonus\s+)?(?:points|miles)\b/i;

function cleanMerchant(s: string): string {
  return s
    .replace(/^shop (?:now )?(?:at|with)\s+(.+?)!?$/i, '$1')
    .replace(/\s*[-–—]\s*special (?:amex |american express |card ?member )?offer\b.*$/i, '')
    .replace(/[®™℠]/g, '')
    .replace(/^[✓✔•·\s]+|[\s:–—-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function expiryOf(rest: string, now: Date): Date | null {
  const d = parseOfferDate(rest);
  if (d) return d;
  const day = (n: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + n));
  const m = /\bin\s+(\d{1,3})\s+days?\b/i.exec(rest) ?? /^(\d{1,3})\s*d(?:ays?)?\s+left\b/i.exec(rest);
  if (m) return day(Number(m[1]));
  if (/\btoday\b/i.test(rest)) return day(0);
  if (/\btomorrow\b/i.test(rest)) return day(1);
  return null;
}

interface Group {
  entries: Array<{ kind: 'cand' | 'terms'; text: string }>;
  /** where it counts, as the page says it */
  where: string | null;
  expiry: Date | null;
  sawExpiry: boolean;
  added: boolean;
  section: string | null;
}

export function parseOfferPage(text: string, opts: { issuerCode?: string | null; hints?: PageHints; now?: Date; max?: number; offersPage?: boolean } = {}): { offers: PageOffer[]; ownPage: OwnPageOffer | null; diagnostics: OfferDiagnostics } {
  const hints = opts.hints ?? pageHintsFor(opts.issuerCode);
  const now = opts.now ?? new Date();
  const max = opts.max ?? 1000; // Citi lists several hundred
  const lines = pageLines(text);
  // a benefits page ("$25 To Go", "Earned this Year") also has "Receive up to $25 back…" lines: there, only an offer with
  // an expiry counts
  const progressLines = lines.filter((l) => /\bto go\b|^earned this year|\bearned (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(l)).length;
  const sections: string[] = [];
  const offers: PageOffer[] = [];
  const unread: string[] = [];
  let crossSells = 0;
  let blocks = 0;
  let section: string | null = null;
  let cur: Group | null = null;
  /** the previous line closed an offer (its expiry), so a badge now belongs to it */
  let justEmitted = false;
  let own: OwnPageOffer | null = null;
  let inOwn = false;
  const fresh = (): Group => ({ entries: [], where: null, expiry: null, sawExpiry: false, added: false, section });

  const emit = (o: PageOffer) => {
    if (offers.length < max) offers.push(o);
  };

  const flush = () => {
    const g = cur;
    cur = null;
    if (!g || !g.entries.length) return;
    blocks++;
    const firstTerms = g.entries.findIndex((e) => e.kind === 'terms');
    const cands = g.entries.map((e, i) => ({ ...e, i })).filter((e) => e.kind === 'cand');
    let merchantAt = -1;
    if (firstTerms < 0) merchantAt = cands.length ? cands[cands.length - 1].i : -1;
    else {
      const before = cands.filter((c) => c.i < firstTerms);
      const last = before[before.length - 1];
      const tagline = hints.taglines && before.length > 1 && last.i === before[before.length - 2].i + 1 && (TAGLINE.test(last.text) || last.text.split(' ').length >= 5);
      merchantAt = tagline ? before[before.length - 2].i : before.length ? last.i : (cands.find((c) => c.i > firstTerms)?.i ?? -1);
    }
    // lines before the merchant that never got terms or an expiry: banners
    const orphans = cands.filter((c) => c.i < merchantAt && (firstTerms < 0 || c.i < firstTerms));
    crossSells += orphans.length;
    const terms = g.entries.filter((e) => e.kind === 'terms').map((e) => e.text);
    const merchantRaw = merchantAt >= 0 ? g.entries[merchantAt].text : '';
    const merchant = cleanMerchant(merchantRaw);
    const all = [merchantRaw, ...terms].join(' ');
    const termsText = terms.join(' ');
    const parsed = terms.length ? parseOfferLine(`X: ${termsText}`) : null;
    const reward = !!parsed && !parsed.issues.includes('reward not found');
    const productish = PRODUCT.test(all);
    const pointsBanner = reward && parsed!.offerType === 'POINTS_BONUS' && parsed!.points != null && parsed!.minSpendCents == null && !opts.offersPage && POINTS_ONLY.test(termsText);
    if (!merchant || merchant.length < 2 || NOT_A_STORE.test(merchant)) {
      if (terms.length) unread.push(...terms.map((t) => maskLine(t).slice(0, 100)));
      return;
    }
    if (!g.sawExpiry && (productish || pointsBanner || !reward || progressLines >= 2)) {
      crossSells++;
      return;
    }
    const enrolled = g.added || sectionKind(g.section, hints) === 'added';
    const redemptions = /\bup to\s+(\d{1,3})\s+times\b/i.exec(termsText);
    const total = /\btotal of\s+\$\s?([\d,]+(?:\.\d{2})?)/i.exec(termsText);
    const base = parsed ?? parseOfferLine('X: none')!;
    emit({
      ...base,
      merchantText: merchant,
      offerType: reward ? base.offerType : 'STATEMENT_CREDIT',
      valueCents: reward ? base.valueCents : 0,
      percent: reward ? base.percent : null,
      maxRewardCents: reward ? base.maxRewardCents : null,
      points: reward ? base.points : null,
      minSpendCents: reward ? base.minSpendCents : null,
      endsAt: g.expiry,
      raw: maskLine(terms.length ? `${merchant}: ${termsText}` : merchant),
      issues: reward ? [] : ['terms not shown'],
      enrolled,
      section: g.section,
      maxRedemptions: redemptions ? Number(redemptions[1]) : null,
      maxTotalCents: total ? Math.round(Number(total[1].replace(/,/g, '')) * 100) : null,
      termsShown: reward,
      terms: terms.length ? maskLine(termsText).slice(0, 600) : null,
    });
    if (g.where && terms.length) {
      const o = offers[offers.length - 1];
      o.raw = `${o.raw} (${maskLine(g.where)})`;
    }
  };

  for (const [at, l] of lines.entries()) {
    if (hints.ownPage && !own && l.toLowerCase() === hints.ownPage) {
      const badge: boolean = (cur as Group | null)?.added === true || (justEmitted && offers[offers.length - 1]?.enrolled === true);
      flush();
      own = { terms: '', enrolled: badge };
      inOwn = true;
      justEmitted = false;
      continue;
    }
    if (inOwn && own) {
      if (ADDED_BADGE.test(l)) {
        own.enrolled = true;
        continue;
      }
      if (!own.terms) {
        if (isTerms(l)) own.terms = maskLine(l);
        continue;
      }
      // more small print, a button or the end date; a short line begins the similar offers below
      if (l.length > 120 || isNoise(l, hints) || EXPIRY.test(l) || DAYS_LEFT.test(l) || WHERE.test(l)) continue;
      inOwn = false;
    }
    // a bare "Added" / "Enrolled" (no count) is the badge of the offer it sits in, or of the one that just ended
    if (ADDED_BADGE.test(l) && !/\(\d+\)/.test(l)) {
      if (cur?.entries.length) cur.added = true;
      else if (justEmitted && offers.length) offers[offers.length - 1].enrolled = true;
      continue;
    }
    justEmitted = false;
    const h = headerOf(l, hints);
    if (h) {
      flush();
      section = h;
      if (!sections.includes(h)) sections.push(h);
      continue;
    }
    if (isNoise(l, hints)) continue;
    const exp = EXPIRY.exec(l) ?? DAYS_LEFT.exec(l);
    if (exp && l.length < 60) {
      if (cur) {
        cur.expiry = expiryOf(exp[1], now);
        cur.sawExpiry = true;
        const n = offers.length;
        flush();
        justEmitted = offers.length > n;
      }
      continue;
    }
    // "Merchant: terms" on one line (and not a terms sentence that merely holds a colon)
    if (!isTerms(l.split(/:|\s[-–—]\s/)[0])) {
      const one = parseOfferLine(l);
      if (one && one.merchantText && !NOT_A_STORE.test(cleanMerchant(one.merchantText)) && !one.issues.some((x) => x !== 'no expiry date') && !PRODUCT.test(l)) {
        flush();
        blocks++;
        emit({ ...one, merchantText: cleanMerchant(one.merchantText), raw: maskLine(one.raw), enrolled: sectionKind(section, hints) === 'added', section, maxRedemptions: null, maxTotalCents: null, termsShown: true, terms: maskLine(one.raw).slice(0, 600) });
        continue;
      }
    }
    if (isTerms(l)) {
      if (cur && cur.entries.some((e) => e.kind === 'terms') && cur.entries.some((e) => e.kind === 'cand')) flush();
      // "Ollie's" · "Etsy8% cash back" · "5% cash back": another store's line stands inside this offer
      const inside = cur && cur.entries.length && cur.entries.every((e) => e.kind === 'cand') ? GLUED.exec(l) : null;
      const next = inside && lines.slice(at + 1).find((x) => !isNoise(x, hints));
      if (inside && next && !isTerms(inside[1]) && isTerms(next) && !GLUED.test(next)) {
        const outer: Group | null = cur;
        cur = { ...fresh(), entries: [{ kind: 'cand', text: inside[1] }, { kind: 'terms', text: `${inside[2]}${inside[3]}` }] };
        flush();
        cur = outer;
        continue;
      }
      cur ??= fresh();
      const glued = cur.entries.some((e) => e.kind === 'cand') ? null : GLUED.exec(l);
      if (glued && !isTerms(glued[1])) cur.entries.push({ kind: 'cand', text: glued[1] }, { kind: 'terms', text: `${glued[2]}${glued[3]}` });
      else cur.entries.push({ kind: 'terms', text: l });
      continue;
    }
    if (WHERE.test(l) && l.length <= 120) {
      if (cur) cur.where = l;
      continue;
    }
    if (l.length > 120) continue; // a paragraph of fine print
    if (cur && cur.entries.some((e) => e.kind === 'terms') && cur.entries.some((e) => e.kind === 'cand')) flush();
    cur ??= fresh();
    cur.entries.push({ kind: 'cand', text: l });
  }
  flush();

  const creditsPage = progressLines >= 2 || sections.some((s) => /credit|spend progress|completed benefits/.test(s));
  return { offers, ownPage: own?.terms ? own : null, diagnostics: { textLength: text.length, lines: lines.length, sections, blocks, crossSells, unread: unread.slice(0, 5), creditsPage } };
}
