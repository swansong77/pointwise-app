import {
  cardExternalKey,
  matchWalletCard,
  programSubAccountStrategy,
  reconcileAccountBalance,
  sanitizePoints,
} from '../../../src/domain/balance-reconciliation';
import { parseCardBalancesFromText, parseLoyaltyText, programByCode } from '../../../src/domain/loyalty-email';

describe('balance reconciliation and negative guards', () => {
  const now = new Date('2026-12-09T12:00:00Z');

  it('calculates SUM(active cards) and marks MATCHED when all Chase cards match reported total', () => {
    const cards = [
      { externalKey: 'card:4302', subType: 'CARD' as const, status: 'ACTIVE' as const, active: true, balance: 98450, capturedAt: now },
      { externalKey: 'card:4303', subType: 'CARD' as const, status: 'ACTIVE' as const, active: true, balance: 17305, capturedAt: now },
      { externalKey: 'card:4301', subType: 'CARD' as const, status: 'ACTIVE' as const, active: true, balance: 11985, capturedAt: now },
      { externalKey: 'card:4304', subType: 'CARD' as const, status: 'ACTIVE' as const, active: true, balance: 46120, capturedAt: now },
      { externalKey: 'card:4305', subType: 'CARD' as const, status: 'ACTIVE' as const, active: true, balance: 21640, capturedAt: now },
    ];
    const rec = reconcileAccountBalance({
      strategy: programSubAccountStrategy('CHASE_UR'),
      currentBalance: 0,
      reportedBalance: 195500,
      subAccounts: cards,
      expectedCardCount: 5,
      now,
    });
    expect(rec.calculatedBalance).toBe(195500);
    expect(rec.reportedBalance).toBe(195500);
    expect(rec.reconciliationDelta).toBe(0);
    expect(rec.verificationStatus).toBe('MATCHED');
    expect(rec.effectiveBalance).toBe(195500);
  });

  it('uses calculated total as primary balance on MISMATCH while surfacing reconciliationDelta', () => {
    const cards = [
      { externalKey: 'card:4302', subType: 'CARD' as const, status: 'ACTIVE' as const, active: true, balance: 98450, capturedAt: now },
      { externalKey: 'card:4303', subType: 'CARD' as const, status: 'ACTIVE' as const, active: true, balance: 17305, capturedAt: now },
    ];
    const rec = reconcileAccountBalance({
      strategy: 'ADDITIVE_CARDS',
      currentBalance: 117113,
      reportedBalance: 117113,
      subAccounts: cards,
      expectedCardCount: 2,
      now,
    });
    expect(rec.calculatedBalance).toBe(115755);
    expect(rec.reportedBalance).toBe(117113);
    expect(rec.reconciliationDelta).toBe(-1358);
    expect(rec.verificationStatus).toBe('MISMATCH');
    expect(rec.effectiveBalance).toBe(115755);
  });

  it('marks PARTIAL and preserves higher reported total when some cards are missing or uncaptured', () => {
    const rec = reconcileAccountBalance({
      strategy: 'ADDITIVE_CARDS',
      currentBalance: 195500,
      reportedBalance: 195500,
      subAccounts: [{ externalKey: 'card:4303', subType: 'CARD', status: 'ACTIVE', active: true, balance: 17305, capturedAt: now }],
      expectedCardCount: 5,
      now,
    });
    expect(rec.verificationStatus).toBe('PARTIAL');
    expect(rec.calculatedBalance).toBe(17305);
    expect(rec.effectiveBalance).toBe(195500);
  });

  it('keeps shared-pool ecosystems (Amex MR, Bilt) on parent balance without double-summing cards', () => {
    expect(programSubAccountStrategy('AMEX_MR')).toBe('SHARED_POOL_ASSOCIATED');
    expect(programSubAccountStrategy('BILT_POINTS')).toBe('SHARED_POOL_ASSOCIATED');
    const rec = reconcileAccountBalance({
      strategy: programSubAccountStrategy('AMEX_MR'),
      currentBalance: 185000,
      reportedBalance: 185000,
      subAccounts: [{ externalKey: 'card:1008', subType: 'CARD', status: 'ACTIVE', active: true, balance: 0, capturedAt: now }],
      expectedCardCount: 2,
      now,
    });
    expect(rec.verificationStatus).toBe('MATCHED');
    expect(rec.effectiveBalance).toBe(185000);
    expect(rec.calculatedBalance).toBeNull();
  });

  it('rejects negative balances and isolates household / AU / business wallet cards', () => {
    expect(sanitizePoints(-194500)).toBeNull();
    expect(sanitizePoints(NaN)).toBeNull();
    expect(sanitizePoints(195500)).toBe(195500);
    expect(cardExternalKey('Chase Freedom', '•••• 4303')).toBe('card:4303');

    const wallet = [
      { id: 'w1', profileId: 'alex', lastFour: '4303', nickname: 'Chase Freedom (Alex)', cardholder: 'PRIMARY', cardName: 'Chase Freedom' },
      { id: 'w2', profileId: 'sam', lastFour: '4301', nickname: 'Chase Freedom (AU)', cardholder: 'AUTHORIZED_USER', cardName: 'Chase Freedom' },
      { id: 'w3', profileId: 'alex', lastFour: '4304', nickname: 'Ink Business Unlimited', cardholder: 'PRIMARY', cardName: 'Ink Business Unlimited' },
    ];
    expect(matchWalletCard(wallet, 'Chase Freedom', '4301', 'alex')?.id).toBe('w1');
    expect(matchWalletCard(wallet, 'Ink Business Unlimited', '4304', 'alex')?.id).toBe('w3');
    expect(matchWalletCard(wallet, 'Chase Freedom', '4301', 'sam')?.id).toBe('w2');
  });

  it('rejects negative numbers and dollar balances in loyalty-email parsing while reading WF/Bilt and multi-card lines', () => {
    const chase = programByCode('CHASE_UR')!;
    const badText = 'Current balance: $1,234.56\nUltimate Rewards points -194,500';
    const parsedBad = parseLoyaltyText(chase, '', badText, now);
    expect(parsedBad.observations.find((o) => o.field === 'balance')).toBeUndefined();

    const cardsText = [
      'Total available points: 195,500',
      'Chase Sapphire Reserve (...4302) 98,450 pts',
      'Chase Freedom (...4303) 17,305 pts',
      'Ink Business Preferred ••4305 21,640 points',
    ].join('\n');
    const cards = parseCardBalancesFromText(cardsText);
    expect(cards).toEqual([
      { cardName: 'Chase Sapphire Reserve', last4: '4302', balance: 98450 },
      { cardName: 'Chase Freedom', last4: '4303', balance: 17305 },
      { cardName: 'Ink Business Preferred', last4: '4305', balance: 21640 },
    ]);

    const wf = parseLoyaltyText(programByCode('WF_REWARDS')!, '', 'Wells Fargo Rewards: 45,200 points', now);
    expect(wf.observations.find((o) => o.field === 'balance')?.value).toBe(45200);
    const bilt = parseLoyaltyText(programByCode('BILT_POINTS')!, '', 'Bilt Points 88,400', now);
    expect(bilt.observations.find((o) => o.field === 'balance')?.value).toBe(88400);
  });
});
