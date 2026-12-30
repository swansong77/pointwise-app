/**
 * Pure formatting and context-detection helpers for PointWise Companion UI.
 */
import { CATEGORY_LABEL as CARD_CAT_LABEL, issuerForHost, type IssuerInfo } from './cards-capture.js';
import { findMerchantForHost, type MerchantHost } from './checkout-advisor.js';
import { hostMatches, programForHost, type Category as ProgramCategory, type ProgramInfo } from './loyalty-capture.js';
import type { SiteLink } from './actions.js';

export const PROGRAM_CATEGORY_LABEL: Record<ProgramCategory, string> = {
  AIRLINE: 'Airlines',
  HOTEL: 'Hotels',
  BANK: 'Bank rewards',
  OTHER: 'Other',
};

export { CARD_CAT_LABEL };

/** One captured offer that isn't on the card yet (GET offer-automation/extension/offers). */
export interface OpenOffer {
  id: string;
  /** missing from servers before 2.3.0: then offers can't be shown one by one */
  externalId?: string;
  cardKey?: string;
  terms?: string | null;
  merchant: string;
  title: string;
  valueCents: number;
  endsAt: string | null;
  decision: string;
  reason: string | null;
  score: number | null;
  cardLastFour: string | null;
}

export const isRecommended = (o: Pick<OpenOffer, 'decision'>): boolean => o.decision === 'RECOMMENDED' || o.decision === 'APPROVED';

/** "Nordstrom: Spend $200 or more, earn $50 back" → the part after the store, which stands above it. */
export function offerTerms(o: Pick<OpenOffer, 'merchant' | 'title'>): string {
  if (!o.title.toLowerCase().startsWith(o.merchant.toLowerCase())) return o.title;
  return o.title.slice(o.merchant.length).replace(/^\s*[:\u2013\u2014-]?\s*/, '') || 'Terms not shown on the page';
}

/** Recommended ones and those to look at first; what PointWise set aside as not worth much folds away. */
export function groupOffers(offers: OpenOffer[]): { main: OpenOffer[]; rest: OpenOffer[] } {
  return { main: offers.filter((o) => o.decision !== 'IGNORED'), rest: offers.filter((o) => o.decision === 'IGNORED') };
}

/**
 * How an offers page is laid out, for when offers were missed: the lines about rewards with the two lines before and after
 * them, digits replaced by #. No balance, card number or greeting is in it, so it can be sent when asking for help.
 */
export function maskedOfferLines(text: string, max = 60): string[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const reward = (l: string) => l.length <= 140 && /%|\$\s?\d|\d\s*x\b|\b(?:miles?|points?|pts|cash ?back|expires?|ends)\b/i.test(l) && !/\b(?:balance|available credit|payment|account ending|ending in)\b/i.test(l);
  const keep = new Set<number>();
  lines.forEach((l, i) => { if (reward(l)) for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k < lines.length) keep.add(k); });
  return [...keep].sort((a, b) => a - b).map((i) => lines[i]).filter((l) => !/\b(?:hi|hello|welcome|balance|available credit|payment|ending in|@)\b|@/i.test(l)).slice(0, max).map((l) => l.slice(0, 140).replace(/\d/g, '#'));
}

export const counted = (n: number, one: string): string => `${n} ${n === 1 ? one : `${one}s`}`;

/** The offers of one card, and those the page did not tie to a card. No card chosen: all of them. */
export function forCard(offers: OpenOffer[], lastFour: string | null): OpenOffer[] {
  return lastFour ? offers.filter((o) => !o.cardLastFour || o.cardLastFour.slice(-4) === lastFour.slice(-4)) : offers;
}

/** What a reading of the offers page gave, and which card it was saved for. */
export function offersRead(b: { ownPage?: string; accepted?: boolean; reason?: string; found?: number; enrolled?: number; cardMatched?: boolean; cardLastFour?: string | null }, cardsHere: number): string {
  if (b.accepted === false) return b.reason ?? 'No offers were recognised on this page.';
  if (b.ownPage) return `${b.ownPage} is on your card. Recorded in PointWise.`;
  const found = b.found ?? 0;
  const head = `${found} ${found === 1 ? 'offer' : 'offers'} read${b.cardMatched && b.cardLastFour ? ` for the card …${b.cardLastFour}` : ''}${b.enrolled ? `, ${b.enrolled} already added` : ''}.`;
  return !b.cardMatched && cardsHere > 1 ? `${head} The page doesn't say which card it is for: choose the card above and read again.` : head;
}

/** "9 of 11 offers added. 2 not added: The offer was not found on this page." */
export function addSummary(results: Array<{ outcome: string; message?: string }>): string {
  const ok = results.filter((r) => r.outcome !== 'FAILURE').length;
  const why = new Map<string, number>();
  for (const r of results) if (r.outcome === 'FAILURE') why.set(r.message ?? 'The page did not accept it.', (why.get(r.message ?? 'The page did not accept it.') ?? 0) + 1);
  const n = results.length;
  return [`${ok} of ${n} ${n === 1 ? 'offer' : 'offers'} added.`, ...[...why].map(([m, c]) => `${c} not added: ${m}`)].join(' ');
}

/** What the member should know before turning on automatic adding where the bank speaks against scripts. */
export function pressNote(code: string, name: string): string {
  if (code === 'CAPITAL_ONE') return "PointWise presses Activate where an offer has it. Most Capital One offers have nothing to add: you open the store from the offer each time you shop. Capital One's terms for offers were not checked.";
  if (code === 'CHASE') return "Chase's terms count scripts as unauthorized use. Chase could restrict or close your accounts for this. PointWise doesn't hide what it does. You decide, for your own accounts.";
  return `${name}'s terms may not allow this. You decide, for your own accounts.`;
}

/** The banks where this member has cards and offers can be read, those with waiting offers first. */
export function offerBanks(codes: string[], issuers: IssuerInfo[], banks: Array<{ code: string; waiting: number; lastReadAt: string | null }>): Array<{ code: string; name: string; url: string; waiting: number; lastReadAt: string | null }> {
  const have = new Set(codes);
  return issuers
    .filter((i) => have.has(i.code) && i.offersUrl)
    .map((i) => ({ code: i.code, name: i.name, url: i.offersUrl!, waiting: 0, lastReadAt: null, ...banks.find((b) => b.code === i.code) }))
    .sort((a, b) => b.waiting - a.waiting || a.name.localeCompare(b.name));
}

export type TabContext =
  | { kind: 'none' }
  | { kind: 'issuer'; issuer: IssuerInfo; host: string; program?: ProgramInfo; preferLoyalty?: boolean }
  | { kind: 'program'; program: ProgramInfo; host: string; linked?: SiteLink }
  | { kind: 'merchant'; merchant: MerchantHost; host: string }
  | { kind: 'unknown'; host: string };

const REWARDS_PORTAL_RE = /ultimatereward|thankyou|membershiprewards|rewards|points|redemption/i;

export function detectSiteContext(
  tabUrl: string | undefined,
  issuers: IssuerInfo[],
  programs: ProgramInfo[],
  merchants: MerchantHost[],
  links: SiteLink[] = [],
): TabContext {
  if (!tabUrl) return { kind: 'none' };
  let u: URL;
  try {
    u = new URL(tabUrl);
  } catch {
    return { kind: 'none' };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { kind: 'none' };
  const host = u.hostname.toLowerCase();

  const program = u.protocol === 'https:' ? programForHost(host, programs) : null;
  const issuer = u.protocol === 'https:' ? issuerForHost(host, issuers) : null;
  if (issuer) {
    const preferLoyalty = Boolean(program && (REWARDS_PORTAL_RE.test(host) || REWARDS_PORTAL_RE.test(u.pathname)));
    return { kind: 'issuer', issuer, host, ...(program ? { program } : {}), ...(preferLoyalty ? { preferLoyalty: true } : {}) };
  }

  if (program) return { kind: 'program', program, host };

  const merchant = findMerchantForHost(host, merchants);
  if (merchant) return { kind: 'merchant', merchant, host };

  const linked = links.find((l) => hostMatches(host, [l.host]));
  if (linked) {
    return {
      kind: 'program',
      program: { code: linked.accountId, name: linked.label, domains: [linked.host], tuned: false },
      host,
      linked,
    };
  }
  return u.protocol === 'https:' ? { kind: 'unknown', host } : { kind: 'none' };
}

export function ago(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return 'never';
  const ms = now.getTime() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return 'just now';
  const m = Math.floor(ms / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
