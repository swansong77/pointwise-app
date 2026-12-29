import { annualFee } from '../../src/domain/calculator';
import { bonusProgress, upcomingRenewals } from '../../src/domain/insights';
import type { DomainWalletCard } from '../../src/domain/types';

const NOW = new Date('2026-12-28T12:00:00Z');
const card = (over: Partial<DomainWalletCard> = {}, auFee: number | null = null): DomainWalletCard => ({
  id: 'c1', nickname: null, status: 'APPROVED', approvedAt: new Date('2026-11-01T00:00:00Z'), closedAt: null, annualFeeOverrideCents: null, bonusEarned: false, bonusSpendCents: 0, selectedCategoryIds: [],
  card: { id: 'k', name: 'Reserve', color: '#000', type: 'PERSONAL', annualFeeCents: 55_000, authorizedUserFeeCents: auFee, bonusSpendCents: 600_000, bonusMonths: 3, bonusPoints: 80_000, currency: { id: 'x', code: 'X', centsPerPoint: 1, isCash: false }, rewards: [] },
  ...over,
});
const au = { cardholder: 'AUTHORIZED_USER' as const };

describe('an authorized-user card', () => {
  it('costs the fee for an authorized user, not the main card’s fee again', () => {
    expect(annualFee(card())).toBe(55_000);
    expect(annualFee(card(au))).toBe(0);
    expect(annualFee(card(au, 7_500))).toBe(7_500);
  });
  it('keeps an amount the household entered itself', () => {
    expect(annualFee(card({ ...au, annualFeeOverrideCents: 19_500 }, 7_500))).toBe(19_500);
  });
  it('has no welcome bonus to chase, and renews only when it has a fee', () => {
    expect(bonusProgress([card(), card({ ...au, id: 'c2' })], NOW).map((b) => b.walletCardId)).toEqual(['c1']);
    expect(upcomingRenewals([card(), card({ ...au, id: 'c2' }), card({ ...au, id: 'c3' }, 7_500)], NOW, 366).map((r) => [r.walletCardId, r.annualFeeCents])).toEqual([['c1', 55_000], ['c3', 7_500]]);
  });
});
