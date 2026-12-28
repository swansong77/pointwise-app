import { join } from 'path';
import {
  matchWalletCard,
  validateCardIdentityCandidate,
  WalletCardCandidate,
} from '../../../src/domain/balance-reconciliation';
import { parseCardBalancesFromText } from '../../../src/domain/loyalty-email';
import { LoyaltyIngestService } from '../../../src/loyalty/loyalty-ingest.service';

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
const domMod: any = require(join(__dirname, '../../../../extension-common/src/loyalty-dom'));

describe('OPP-CHASE-UR-002: Chase card identity resolution & historical repair', () => {
  it('extension parseRewardsExtraction rejects merchants/transactions/holders and extracts holder + account IDs cleanly', () => {
    const ext = domMod.parseRewardsExtraction({
      text: [
        'Hi, Jordan Rivera',
        'WAL-MART ••4102 73 pts $42.19 12/01/2026',
        'SAMS CLUB ••4103 +37 pts',
        'RIVERA ••4101 902 pts',
        'Total available Ultimate Rewards points: 192,942',
      ].join('\n'),
      switcherLabels: [
        'Chase Sapphire Reserve (...4302) 98,450 pts',
        'Jordan Rivera | Chase Freedom Unlimited (...4101) 902 pts',
        'Riley Brooks | Chase Freedom Unlimited (...4102) 17,305 pts',
        'Chase Freedom (...4103) 11,985 pts',
        'Ink Business Preferred (...4305) 64,300 pts',
      ],
      switcherAccountIds: {
        'Jordan Rivera | Chase Freedom Unlimited (...4101) 902 pts': 'chase-acct-4101',
      },
      tileSnippets: [
        'WAL-MART (...4102) 73 pts',
        'SAMS CLUB (...4103) 37 pts',
      ],
    });

    expect(ext.cards).toEqual([
      { cardName: 'Chase Sapphire Reserve', last4: '4302', balance: 98450 },
      { cardName: 'Chase Freedom Unlimited', last4: '4101', balance: 902, providerAccountId: 'chase-acct-4101', accountHolderName: 'Jordan Rivera' },
      { cardName: 'Chase Freedom Unlimited', last4: '4102', balance: 17305, accountHolderName: 'Riley Brooks' },
      { cardName: 'Chase Freedom', last4: '4103', balance: 11985 },
      { cardName: 'Ink Business Preferred', last4: '4305', balance: 64300 },
    ]);
  });

  it('text parser and domain validator reject merchant names, transaction cues, and holder names across all programs', () => {
    expect(validateCardIdentityCandidate('WAL-MART')).toEqual({ ok: false, reason: 'MERCHANT_OR_TRANSACTION' });
    expect(validateCardIdentityCandidate('SAMS CLUB')).toEqual({ ok: false, reason: 'MERCHANT_OR_TRANSACTION' });
    expect(validateCardIdentityCandidate('COSTCO')).toEqual({ ok: false, reason: 'MERCHANT_OR_TRANSACTION' });
    expect(validateCardIdentityCandidate('AMAZON')).toEqual({ ok: false, reason: 'MERCHANT_OR_TRANSACTION' });
    expect(validateCardIdentityCandidate('TARGET')).toEqual({ ok: false, reason: 'MERCHANT_OR_TRANSACTION' });
    expect(validateCardIdentityCandidate('RIVERA', { holderNames: ['Jordan Rivera'] })).toEqual({ ok: false, reason: 'HOLDER_NAME' });
    expect(validateCardIdentityCandidate('Jordan Rivera', { holderNames: ['Jordan Rivera'] })).toEqual({ ok: false, reason: 'HOLDER_NAME' });
    expect(validateCardIdentityCandidate('Chase Freedom Unlimited')).toEqual({ ok: true });
    expect(validateCardIdentityCandidate('Citi Strata Premier')).toEqual({ ok: true });
    expect(validateCardIdentityCandidate('Amex Business Gold')).toEqual({ ok: true });
    expect(validateCardIdentityCandidate('Capital One Venture X')).toEqual({ ok: true });
    expect(validateCardIdentityCandidate('Wells Fargo Autograph')).toEqual({ ok: true });
    expect(validateCardIdentityCandidate('Bilt Mastercard')).toEqual({ ok: true });

    const parsed = parseCardBalancesFromText([
      'WAL-MART ••4102 73 pts',
      'SAMS CLUB ••4103 37 pts',
      'RIVERA ••4101 902 pts',
      'Chase Freedom ••4103 11,985 pts',
    ].join('\n'));
    expect(parsed).toEqual([{ cardName: 'Chase Freedom', last4: '4103', balance: 11985 }]);
  });

  it('matches cards by Priority 1 providerAccountId, Priority 2 last4, Priority 3 product name across duplicate card names & AUs', () => {
    const cards: WalletCardCandidate[] = [
      { id: 'wc-1', profileId: 'p1', lastFour: '4101', nickname: 'Jordan Freedom', cardholder: 'PRIMARY', cardName: 'Chase Freedom Unlimited', sourceRef: 'chase-acct-4101', holderName: 'Jordan Rivera' },
      { id: 'wc-2', profileId: 'p2', lastFour: '4102', nickname: null, cardholder: 'AUTHORIZED_USER', cardName: 'Chase Freedom Unlimited', sourceRef: 'chase-acct-4102', holderName: 'Riley Brooks' },
    ];

    // Priority 1: providerAccountId overrides ambiguity cleanly
    expect(matchWalletCard(cards, 'Freedom', null, null, 'chase-acct-4101')?.id).toBe('wc-1');
    // Priority 2: duplicate product names separated cleanly by last4 & member scope
    expect(matchWalletCard(cards, 'Chase Freedom Unlimited', '4102', null)?.id).toBe('wc-2');
    expect(matchWalletCard(cards, 'Chase Freedom Unlimited', '4102', 'p2')?.id).toBe('wc-2');
    // Household isolation: p1 scope never leaks p2's card (wc-2)
    expect(matchWalletCard(cards, 'Chase Freedom Unlimited', '4102', 'p1')).toBeNull();
    // Priority 3: refuses to match merchant names by product token
    expect(matchWalletCard(cards, 'WAL-MART', null, 'p1')).toBeNull();
  });

  it('LoyaltyIngestService preserves CreditCard.name in cardProductName, separates nickname/holder, and rejects suspect updates', async () => {
    const subsStore = new Map<string, any>();
    subsStore.set('acct-ur|card:4102', {
      id: 'sub-4102',
      userId: 'u1',
      loyaltyAccountId: 'acct-ur',
      walletCardId: 'wc-4102',
      subType: 'CARD',
      externalKey: 'card:4102',
      cardName: 'Chase Freedom Unlimited',
      cardProductName: 'Chase Freedom Unlimited',
      last4: '4102',
      balance: 17305,
      active: true,
      status: 'ACTIVE',
      capturedAt: new Date(),
    });

    const acct: any = {
      id: 'acct-ur',
      userId: 'u1',
      profileId: 'p1',
      programId: null,
      currencyId: 'cur-ur',
      balance: 17305,
      reportedBalance: null,
      provenance: {},
      updatedAt: new Date(),
      createdAt: new Date(),
      balanceObservedAt: null,
      lastActivityAt: null,
      emailUpdates: true,
    };

    const obsLog: any[] = [];
    const prisma: any = {
      profile: {
        findMany: jest.fn(async () => [{ nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }]),
      },
      walletCard: {
        findMany: jest.fn(async () => [
          {
            id: 'wc-4102',
            profileId: 'p1',
            lastFour: '4102',
            nickname: null,
            sourceRef: 'chase-acct-4102',
            cardholder: 'PRIMARY',
            profile: { nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' },
            card: { name: 'Chase Freedom Unlimited', currency: { code: 'CHASE_UR' } },
          },
          {
            id: 'wc-4101',
            profileId: 'p1',
            lastFour: '4101',
            nickname: 'Daily Card',
            sourceRef: 'chase-acct-4101',
            cardholder: 'PRIMARY',
            profile: { nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' },
            card: { name: 'Chase Freedom Unlimited', currency: { code: 'CHASE_UR' } },
          },
        ]),
      },
      loyaltyAccount: {
        findFirst: jest.fn(async () => acct),
        update: jest.fn(async ({ data }: any) => Object.assign(acct, data)),
      },
      subAccountBalance: {
        count: jest.fn(async () => subsStore.size),
        upsert: jest.fn(async ({ where, create, update }: any) => {
          const k = `${where.loyaltyAccountId_externalKey.loyaltyAccountId}|${where.loyaltyAccountId_externalKey.externalKey}`;
          const row = subsStore.has(k) ? { ...subsStore.get(k), ...update } : { id: `sub-${k}`, ...create };
          subsStore.set(k, row);
          return row;
        }),
        findMany: jest.fn(async () => [...subsStore.values()]),
        updateMany: jest.fn(async () => ({ count: subsStore.size })),
      },
      loyaltySyncRun: { create: jest.fn(async () => ({ id: 'run-1' })), update: jest.fn(async () => ({})) },
      loyaltyObservation: {
        create: jest.fn(async ({ data }: any) => {
          obsLog.push(data);
          return data;
        }),
      },
      loyaltyEvent: { create: jest.fn(async () => ({})), aggregate: jest.fn(async () => ({ _sum: { points: 0 } })) },
    };

    const ingest = new LoyaltyIngestService(prisma);
    await ingest.apply(
      {
        userId: 'u1',
        programCode: 'CHASE_UR',
        accountId: 'acct-ur',
        sourceType: 'EXTENSION',
        method: 'extension',
        evidenceHash: 'hash-opp-chase-ur-002',
        now: new Date('2026-12-09T12:00:00Z'),
        cards: [
          // Transaction/holder noise attempting to overwrite 4102 & create 4101 as "RIVERA" — must be rejected
          { cardName: 'WAL-MART', last4: '4102', balance: 73 },
          { cardName: 'RIVERA', last4: '4101', balance: 902 },
          // Legitimate capture with separated providerAccountId
          { cardName: 'Freedom Unlimited', last4: '4101', balance: 902, providerAccountId: 'chase-acct-4101' },
        ],
      },
      [],
    );

    // Existing 4102 identity and real balance preserved
    expect(subsStore.get('acct-ur|card:4102').cardProductName).toBe('Chase Freedom Unlimited');
    expect(subsStore.get('acct-ur|card:4102').balance).toBe(17305);

    // 4101 stores authoritative product name, nickname, and holder separately
    expect(subsStore.get('acct-ur|card:4101').cardProductName).toBe('Chase Freedom Unlimited');
    expect(subsStore.get('acct-ur|card:4101').cardNickname).toBe('Daily Card');
    expect(subsStore.get('acct-ur|card:4101').accountHolderName).toBe('Jordan Rivera');
    expect(subsStore.get('acct-ur|card:4101').providerAccountId).toBe('chase-acct-4101');

    // Suspect rows were logged as REJECTED
    const rejected = obsLog.filter((o) => o.outcome === 'REJECTED');
    expect(rejected).toHaveLength(2);
  });

  it('repairSubAccountIdentities restores legacy corrupted Chase rows from WalletCard / CreditCard catalog', async () => {
    const legacyRows: any[] = [
      {
        id: 'legacy-4101',
        userId: 'u1',
        loyaltyAccountId: 'acct-ur',
        walletCardId: null,
        providerAccountId: null,
        subType: 'CARD',
        cardName: 'RIVERA',
        cardProductName: null,
        cardNickname: null,
        accountHolderName: null,
        last4: '4101',
        status: 'ACTIVE',
        loyaltyAccount: { profileId: 'p1' },
        walletCard: null,
      },
      {
        id: 'legacy-4103',
        userId: 'u1',
        loyaltyAccountId: 'acct-ur',
        walletCardId: null,
        providerAccountId: null,
        subType: 'CARD',
        cardName: 'SAMS CLUB',
        cardProductName: null,
        cardNickname: null,
        accountHolderName: null,
        last4: '4103',
        status: 'ACTIVE',
        loyaltyAccount: { profileId: 'p1' },
        walletCard: null,
      },
      {
        id: 'legacy-9999',
        userId: 'u1',
        loyaltyAccountId: 'acct-ur',
        walletCardId: null,
        providerAccountId: null,
        subType: 'CARD',
        cardName: 'WAL-MART',
        cardProductName: null,
        cardNickname: null,
        accountHolderName: null,
        last4: '9999',
        status: 'ACTIVE',
        loyaltyAccount: { profileId: 'p1' },
        walletCard: null,
      },
    ];

    const prisma: any = {
      subAccountBalance: {
        findMany: jest.fn(async () => legacyRows),
        update: jest.fn(async ({ where, data }: any) => {
          const r = legacyRows.find((x) => x.id === where.id);
          return Object.assign(r, data);
        }),
      },
      walletCard: {
        findMany: jest.fn(async () => [
          { id: 'wc-4101', profileId: 'p1', lastFour: '4101', nickname: null, sourceRef: null, cardholder: 'PRIMARY', profile: { nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }, card: { name: 'Chase Freedom Unlimited' } },
          { id: 'wc-4103', profileId: 'p1', lastFour: '4103', nickname: null, sourceRef: null, cardholder: 'PRIMARY', profile: { nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }, card: { name: 'Chase Freedom' } },
        ]),
      },
      profile: {
        findMany: jest.fn(async () => [{ nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }]),
      },
    };

    const ingest = new LoyaltyIngestService(prisma);
    const summary = await ingest.repairSubAccountIdentities('u1');
    expect(summary).toEqual({ total: 3, repaired: 2, flagged: 1 });
    expect(legacyRows[0]).toMatchObject({
      walletCardId: 'wc-4101',
      cardProductName: 'Chase Freedom Unlimited',
      cardName: 'Chase Freedom Unlimited',
      accountHolderName: 'Jordan Rivera',
    });
    expect(legacyRows[1]).toMatchObject({
      walletCardId: 'wc-4103',
      cardProductName: 'Chase Freedom',
      cardName: 'Chase Freedom',
    });
    expect(legacyRows[2]).toMatchObject({
      status: 'ARCHIVED',
      active: false,
      lastError: expect.stringMatching(/a purchase/),
    });
  });
});
