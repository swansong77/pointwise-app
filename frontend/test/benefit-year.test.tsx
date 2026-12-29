import { describe, expect, it } from 'vitest';
import { segmentText, yearPercent } from '../src/components/benefit-year';
import { cardBasis, cardsText, verificationView } from '../src/lib/accounts-dashboard';

describe('a year of credits', () => {
  it('places dates in the year and keeps them inside it', () => {
    expect([yearPercent('2025-03-02T00:00:00Z', 2026), yearPercent('2026-01-01T00:00:00Z', 2026), yearPercent('2027-03-02T00:00:00Z', 2026)]).toEqual([0, 0, 100]);
    expect(yearPercent('2026-07-02T12:00:00Z', 2026)).toBeCloseTo(50, 1);
  });
  it('says a period in words', () => {
    const s = { start: '2026-03-01T00:00:00Z', end: '2026-04-01T00:00:00Z', lastDay: '2026-03-31T00:00:00Z', amountCents: 1000, usedCents: 400, state: 'MISSED' as const };
    expect(segmentText(s)).toMatch(/^Mar 1, 2026 to Mar 31, 2026: missed, \$4(\.00)? of \$10(\.00)? used$/);
  });
});

describe('the cards behind a balance', () => {
  const card = (last4: string, balance: number | null) => ({ kind: 'CARD', name: 'Skyline Card', last4, balance, capturedAt: '2026-12-29T00:00:00Z' });
  const r = (calculatedBalance: number, ...subAccounts: ReturnType<typeof card>[]) => ({ calculatedBalance, subAccounts, reportedBalance: null, reconciliationDelta: null, verificationStatus: 'MATCHED' }) as never;
  it('one card is named; several are counted', () => {
    expect([cardsText(r(5, card('1111', 5))), cardsText(r(5, card('1111', 5), card('2222', 5))), cardsText(r(0))]).toEqual(['Skyline Card ••1111', '2 cards: ••1111, ••2222', null]);
    expect(cardsText(r(5, ...['1111', '2222', '3333', '4444', '5555'].map((d) => card(d, 1))))).toBe('5 cards: ••1111, ••2222, ••3333 and 2 more');
  });
  it('says whether the cards are added up or show the same account', () => {
    expect([cardBasis(r(5, card('1111', 5))), cardBasis(r(5, card('1111', 5), card('2222', 5))), cardBasis(r(12, card('1111', 5), card('2222', 7)))]).toEqual(['ONE', 'SAME', 'SUM']);
    expect(verificationView(r(5, card('1111', 5), card('2222', 5)))).toMatchObject({ label: 'Same on each card', detail: 'one account, counted once' });
  });
});
