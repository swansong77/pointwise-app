/**
 * Pure multi-card / sub-account balance aggregation, reconciliation, and wallet-card matching.
 * Generic across card-reward ecosystems (Chase UR, Capital One Miles, Citi ThankYou, Wells Fargo,
 * Amex MR, Bilt Rewards) with no hardcoded card names.
 */
import type { BalanceVerificationStatus, LoyaltyDataSource, SubAccountStatus, SubAccountType } from '@prisma/client';
import { validateCardIdentityCandidate } from './card-identity';

export * from './card-identity';

/**
 * ADDITIVE_CARDS: each card has points of its own, the total is their sum. SHARED_POOL_ASSOCIATED: the bank shows one total.
 * SAME_BALANCE_ON_CARDS: an airline or hotel account; every co-brand card shows the balance of that one account, so it counts once.
 */
export type SubAccountStrategy = 'NONE' | 'ADDITIVE_CARDS' | 'SHARED_POOL_ASSOCIATED' | 'SAME_BALANCE_ON_CARDS';

const ADDITIVE_PROGRAMS = new Set(['CHASE_UR', 'C1_MILES', 'CITI_TYP', 'WF_REWARDS']);
const SHARED_POOL_PROGRAMS = new Set(['AMEX_MR', 'BILT_POINTS', 'BOA_POINTS', 'USB_REWARDS']);

export function canonicalProgramCode(code: string | null | undefined, aliases: Record<string, string>): string {
  const c = (code ?? '').trim().toUpperCase();
  if (!c) return '';
  return aliases[c] ?? c;
}

/**
 * Resolves which loyalty ecosystem a captured card balance belongs to.
 * Explicit on-page reward labels (e.g. "ThankYou Points" vs "AAdvantage Miles") take precedence so
 * co-brand, upgraded, or unmapped cards route accurately without issuer-specific special cases.
 */
export function resolveCardEcosystem(params: {
  inferredProgramCode?: string | null;
  walletCurrencyCode?: string | null;
  rewardUnit?: string | null;
  fallbackProgramCode: string;
  aliases: Record<string, string>;
}): string {
  const inferred = canonicalProgramCode(params.inferredProgramCode, params.aliases);
  if (inferred) return inferred;
  const walletCode = canonicalProgramCode(params.walletCurrencyCode, params.aliases);
  if (walletCode) return walletCode;
  const fallback = canonicalProgramCode(params.fallbackProgramCode, params.aliases) || params.fallbackProgramCode.toUpperCase();
  // Guard: never merge a Citi "Total Available Miles" co-brand card balance into Citi ThankYou Points
  if (fallback === 'CITI_TYP' && params.rewardUnit?.toLowerCase() === 'miles') {
    return 'AA_AADVANTAGE';
  }
  return fallback;
}

export function programSubAccountStrategy(programCode: string | null | undefined): SubAccountStrategy {
  const c = (programCode ?? '').toUpperCase();
  if (ADDITIVE_PROGRAMS.has(c)) return 'ADDITIVE_CARDS';
  if (SHARED_POOL_PROGRAMS.has(c)) return 'SHARED_POOL_ASSOCIATED';
  return 'NONE';
}

/** How balances read from cards make up the account's balance. An airline or hotel has one account per member, however many cards earn into it. */
export function cardBalanceStrategy(programCode: string | null | undefined, kind: string | null | undefined): SubAccountStrategy {
  const s = programSubAccountStrategy(programCode);
  if (s !== 'NONE') return s;
  return kind === 'AIRLINE' || kind === 'HOTEL' ? 'SAME_BALANCE_ON_CARDS' : 'ADDITIVE_CARDS';
}

/** The account's balance from its cards when they all show the same account: the newest reading (of several at once, the highest). */
export function sharedCardBalance(cards: Array<{ balance: number; capturedAt: Date | null }>): number | null {
  const read = cards.filter((c) => c.capturedAt).sort((a, b) => b.capturedAt!.getTime() - a.capturedAt!.getTime() || b.balance - a.balance);
  return read.length ? Math.max(0, Math.round(read[0].balance)) : null;
}

export function sanitizePoints(v: unknown): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null;
  const n = Math.round(v);
  if (n < 0 || n > 2_000_000_000) return null;
  return n;
}

export function normalizeLast4(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.match(/(\d{4,5})$/);
  return m ? m[1] : null;
}

export function slugCardName(name: string): string {
  return name
    .toLowerCase()
    .replace(/®|™|℠/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, '-');
}

export function cardExternalKey(cardName: string, last4: string | null | undefined): string {
  const d = normalizeLast4(last4);
  if (d) return `card:${d}`;
  const slug = slugCardName(cardName) || 'unknown';
  return `name:${slug}`.slice(0, 120);
}

export interface WalletCardCandidate {
  id: string;
  profileId: string | null;
  lastFour: string | null;
  nickname: string | null;
  cardholder: string;
  cardName: string;
  sourceRef?: string | null;
  holderName?: string | null;
}

/**
 * Matches a captured card reading against the user's wallet cards without hardcoding card names.
 * Priority 1: issuer/provider account ID (`sourceRef`)
 * Priority 2: exact last-4 digits (disambiguated by profile + normalized product title)
 * Priority 3: authoritative card product name (rejected if candidate fails identity validation)
 */
export function matchWalletCard(
  walletCards: WalletCardCandidate[],
  cardName: string,
  last4: string | null | undefined,
  profileId?: string | null,
  providerAccountId?: string | null,
): WalletCardCandidate | null {
  const scoped = profileId
    ? walletCards.filter((w) => w.profileId === profileId || (w.profileId == null && walletCards.length === 1))
    : walletCards;
  const pool = scoped.length ? scoped : walletCards;

  // Priority 1: Internal provider / issuer account ID
  const pid = (providerAccountId ?? '').trim();
  if (pid) {
    const byPid = pool.filter((w) => w.sourceRef && w.sourceRef.trim() === pid);
    if (byPid.length === 1) return byPid[0];
  }

  // Priority 2: Last 4/5 digits
  const d = normalizeLast4(last4);
  if (d) {
    const byDigits = pool.filter((w) => normalizeLast4(w.lastFour) === d);
    if (byDigits.length === 1) return byDigits[0];
    if (byDigits.length > 1) {
      const target = slugCardName(cardName);
      const exact = byDigits.find((w) => slugCardName(w.cardName) === target || slugCardName(w.nickname ?? '') === target);
      if (exact) return exact;
      return byDigits[0];
    }
  }

  // Priority 3: Normalized product tokens (never match merchants or holder names by name)
  if (!validateCardIdentityCandidate(cardName).ok) return null;
  const tokens = slugCardName(cardName).split('-').filter((t) => t.length > 2 && !['chase', 'card', 'citi', 'amex', 'capital', 'one', 'wells', 'fargo'].includes(t));
  if (!tokens.length) return null;
  const matches = pool.filter((w) => {
    const cand = slugCardName(w.nickname ?? w.cardName);
    return tokens.every((t) => cand.includes(t));
  });
  return matches.length === 1 ? matches[0] : null;
}

export interface ReconcileCardInput {
  id?: string;
  externalKey: string;
  subType: SubAccountType;
  status: SubAccountStatus;
  active: boolean;
  balance: number;
  capturedAt: Date | null;
  captureSource?: LoyaltyDataSource | null;
}

export interface ReconciliationResult {
  calculatedBalance: number | null;
  reportedBalance: number | null;
  reconciliationDelta: number | null;
  verificationStatus: BalanceVerificationStatus;
  /** Primary balance to show on the parent LoyaltyAccount (always >= 0). */
  effectiveBalance: number;
  activeCardCount: number;
  capturedCardCount: number;
  expectedCardCount: number;
}

export function reconcileAccountBalance(params: {
  strategy: SubAccountStrategy;
  currentBalance: number;
  reportedBalance: number | null;
  subAccounts: ReconcileCardInput[];
  expectedCardCount?: number;
  now?: Date;
  freshnessDays?: number;
}): ReconciliationResult {
  const safeCurrent = Math.max(0, Math.round(params.currentBalance || 0));
  const cards = params.subAccounts.filter((s) => s.active && s.subType === 'CARD' && s.status !== 'ARCHIVED');
  // a "total" smaller than one of its own cards was some other number on the page (a selected card, a pending amount)
  const largest = params.strategy === 'ADDITIVE_CARDS' ? Math.max(0, ...cards.map((c) => c.balance || 0)) : 0;
  const given = sanitizePoints(params.reportedBalance);
  const safeReported = given !== null && given < largest ? null : given;

  if (!cards.length || params.strategy === 'NONE') {
    const effective = safeReported ?? safeCurrent;
    return {
      calculatedBalance: null,
      reportedBalance: safeReported,
      reconciliationDelta: null,
      verificationStatus: 'UNVERIFIED',
      effectiveBalance: effective,
      activeCardCount: cards.length,
      capturedCardCount: cards.filter((c) => c.capturedAt != null).length,
      expectedCardCount: Math.max(params.expectedCardCount ?? 0, cards.length),
    };
  }

  if (params.strategy === 'SHARED_POOL_ASSOCIATED') {
    const effective = safeReported ?? safeCurrent;
    return {
      calculatedBalance: null,
      reportedBalance: safeReported,
      reconciliationDelta: null,
      verificationStatus: safeReported != null ? 'MATCHED' : 'UNVERIFIED',
      effectiveBalance: effective,
      activeCardCount: cards.length,
      capturedCardCount: cards.filter((c) => c.capturedAt != null).length,
      expectedCardCount: Math.max(params.expectedCardCount ?? 0, cards.length),
    };
  }

  if (params.strategy === 'SAME_BALANCE_ON_CARDS') {
    const onCards = sharedCardBalance(cards.filter((c) => c.status !== 'UNAVAILABLE'));
    const delta = onCards !== null && safeReported !== null ? onCards - safeReported : null;
    return {
      calculatedBalance: onCards,
      reportedBalance: safeReported,
      reconciliationDelta: delta,
      verificationStatus: onCards === null ? 'UNVERIFIED' : delta ? 'MISMATCH' : 'MATCHED',
      effectiveBalance: onCards ?? safeReported ?? safeCurrent,
      activeCardCount: cards.length,
      capturedCardCount: cards.filter((c) => c.capturedAt != null).length,
      expectedCardCount: Math.max(params.expectedCardCount ?? 0, cards.length),
    };
  }

  const nowMs = (params.now ?? new Date()).getTime();
  const staleWindowMs = (params.freshnessDays ?? 30) * 86_400_000;
  const captured = cards.filter((c) => c.capturedAt != null && c.status !== 'UNAVAILABLE');
  const calculatedBalance = cards.reduce((sum, c) => sum + Math.max(0, Math.round(c.balance || 0)), 0);
  const expectedCardCount = Math.max(params.expectedCardCount ?? 0, cards.length);
  const anyStale = captured.some((c) => c.capturedAt && nowMs - c.capturedAt.getTime() > staleWindowMs);

  // If any active wallet card in this ecosystem has not been captured yet (or failed/is stale), mark PARTIAL
  if (captured.length < expectedCardCount || captured.length === 0 || anyStale) {
    const delta = safeReported != null ? calculatedBalance - safeReported : null;
    // Never downgrade an existing higher verified total or portal total downward from a partial switcher capture.
    const effectiveBalance = Math.max(safeReported ?? 0, calculatedBalance, safeCurrent);
    return {
      calculatedBalance,
      reportedBalance: safeReported,
      reconciliationDelta: delta,
      verificationStatus: 'PARTIAL',
      effectiveBalance,
      activeCardCount: cards.length,
      capturedCardCount: captured.length,
      expectedCardCount,
    };
  }

  if (safeReported == null) {
    return {
      calculatedBalance,
      reportedBalance: null,
      reconciliationDelta: null,
      verificationStatus: 'MATCHED',
      effectiveBalance: calculatedBalance,
      activeCardCount: cards.length,
      capturedCardCount: captured.length,
      expectedCardCount,
    };
  }

  const reconciliationDelta = calculatedBalance - safeReported;
  const verificationStatus: BalanceVerificationStatus = reconciliationDelta === 0 ? 'MATCHED' : 'MISMATCH';
  // Per OPP-CHASE-UR-001 policy: show calculated total as primary parent balance when mismatched,
  // while exposing reportedBalance and reconciliationDelta for full user transparency.
  return {
    calculatedBalance,
    reportedBalance: safeReported,
    reconciliationDelta,
    verificationStatus,
    effectiveBalance: calculatedBalance,
    activeCardCount: cards.length,
    capturedCardCount: captured.length,
    expectedCardCount,
  };
}
