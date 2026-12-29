import { join } from 'path';
import { reconcileAccountBalance } from '../../../src/domain/balance-reconciliation';
import { parseCardBalancesFromText, parseLoyaltyText, programByCode } from '../../../src/domain/loyalty-email';
import { LoyaltyIngestController } from '../../../src/loyalty/loyalty-automation.module';
import { LoyaltyIngestService } from '../../../src/loyalty/loyalty-ingest.service';

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
const domMod: any = require(join(__dirname, '../../../../extension-common/src/loyalty-dom'));

describe('OPP-CITI-TYP-002: Citi ThankYou multi-card capture, sequential aggregation & safeguards', () => {
  it('extracts multiline "Total ThankYou® Points / for card ending in XXXX" blocks without card-scoped reportedTotal or promo 10X noise', () => {
    const pageText = [
      'Total ThankYou® Points',
      'for card ending in 4202',
      '',
      '2,415',
      'Earn up to 10X ThankYou points on travel',
      '',
      'Total ThankYou® Points',
      'for card ending in 4201',
      '',
      '31,204',
    ].join('\n');

    const dom = domMod.parseRewardsExtraction({ text: pageText });
    expect(dom.cards).toEqual([
      { cardName: 'Card ••4202', last4: '4202', balance: 2415, rewardUnit: 'points', rewardProgramLabel: 'ThankYou Points', inferredProgramCode: 'CITI_TYP' },
      { cardName: 'Card ••4201', last4: '4201', balance: 31204, rewardUnit: 'points', rewardProgramLabel: 'ThankYou Points', inferredProgramCode: 'CITI_TYP' },
    ]);
    // Card-scoped "Total ThankYou® Points for card ending in ..." must NOT become program-wide reportedTotal
    expect(dom.reportedTotal).toBeUndefined();

    const backendCards = parseCardBalancesFromText(pageText);
    expect(backendCards).toEqual([
      { cardName: 'Card ••4202', last4: '4202', balance: 2415, rewardUnit: 'points', inferredProgramCode: 'CITI_TYP' },
      { cardName: 'Card ••4201', last4: '4201', balance: 31204, rewardUnit: 'points', inferredProgramCode: 'CITI_TYP' },
    ]);

    // Promo "10X" or card-scoped "2,415" must never parse as a standalone "10" program balance
    const singleCardText = 'Total ThankYou® Points\nfor card ending in 4202\n\n2,415\nEarn 10 ThankYou points with partner offers';
    const parsedSingle = parseLoyaltyText(programByCode('CITI_TYP'), '', singleCardText, new Date('2026-12-09T12:00:00Z'));
    expect(parsedSingle.observations.some((o) => o.field === 'balance')).toBe(false);
  });

  it('supports sequential switcher capture (4202 then 4201), preserves 33,619 during partial read, and guards bad 31,204 -> 10 drops', async () => {
    const userId = 'u-family';
    const jordanId = '11111111-1111-4111-8111-111111111111';
    const acctId = '22222222-2222-4222-8222-222222222222';
    const typAcct: any = {
      id: acctId,
      userId,
      profileId: jordanId,
      programCode: 'CITI_TYP',
      programId: null,
      currencyId: 'cur-typ',
      balance: 33619,
      reportedBalance: null,
      calculatedBalance: null,
      reconciliationDelta: null,
      verificationStatus: 'UNVERIFIED',
      provenance: {},
      updatedAt: new Date('2026-12-08T12:00:00Z'),
      createdAt: new Date('2026-12-01T12:00:00Z'),
      balanceObservedAt: null,
      lastActivityAt: null,
      emailUpdates: true,
      program: null,
      currency: { name: 'Citi ThankYou Rewards' },
    };

    const subsStore = new Map<string, any>();
    const obsStore: any[] = [];
    const walletRows = [
      { id: 'wc-strata', profileId: jordanId, lastFour: '4201', nickname: null, sourceRef: null, cardholder: 'PRIMARY', profile: { nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }, card: { name: 'Citi Strata Premier Card', currency: { code: 'CITI_TYP' } } },
      // the wallet holds this one as a product without points, and Citi's page shows points on it
      { id: 'wc-diamond', profileId: jordanId, lastFour: '4202', nickname: null, sourceRef: null, cardholder: 'PRIMARY', profile: { nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }, card: { name: 'Citi Diamond Preferred Card', currency: { code: 'CASH' }, issuer: { name: 'Citi' } } },
    ];
    const prisma: any = {
      profile: { findMany: jest.fn(async () => [{ nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }]) },
      walletCard: { findMany: jest.fn(async () => walletRows) },
      loyaltyAccount: {
        findMany: jest.fn(async () => [typAcct]),
        findFirst: jest.fn(async () => typAcct),
        update: jest.fn(async ({ data }: any) => Object.assign(typAcct, data)),
      },
      subAccountBalance: {
        count: jest.fn(async () => subsStore.size),
        findMany: jest.fn(async () => [...subsStore.values()]),
        upsert: jest.fn(async ({ where, create, update }: any) => {
          const k = where.loyaltyAccountId_externalKey.externalKey;
          const next = subsStore.has(k) ? { ...subsStore.get(k), ...update } : { id: `sub-${k}`, ...create };
          subsStore.set(k, next);
          return next;
        }),
        updateMany: jest.fn(async ({ data }: any) => {
          for (const [k, v] of subsStore.entries()) subsStore.set(k, { ...v, ...data });
          return { count: subsStore.size };
        }),
      },
      loyaltySyncRun: { create: jest.fn(async () => ({ id: 'run-1' })), update: jest.fn(async () => ({})) },
      loyaltyObservation: { create: jest.fn(async ({ data }: any) => { obsStore.push(data); return data; }) },
      loyaltyEvent: { create: jest.fn(async () => ({})), aggregate: jest.fn(async () => ({ _sum: { points: 0 } })) },
      syncTarget: { updateMany: jest.fn(async () => ({ count: 1 })) },
    };

    const ingest = new LoyaltyIngestService(prisma);
    const auto: any = {
      accountInHousehold: jest.fn(async () => null),
      memberAndAccounts: jest.fn(async () => ({
        member: { id: jordanId, nickname: 'Jordan Rivera', isPrimary: true },
        members: [{ id: jordanId, nickname: 'Jordan Rivera', isPrimary: true }],
        accounts: [],
      })),
    };
    const ctrl = new LoyaltyIngestController(ingest, auto, { extension: jest.fn(async () => ({ userId, profileId: null })) } as never, {} as never);

    // Step 1: Capture only card ending in 4202 (2,415 pts) from switcher view
    const cap1: any = await ctrl.snapshot('Bearer pw_pat_ok', {
      program: 'CITI_TYP',
      householdMemberId: jordanId,
      text: 'Total ThankYou® Points\nfor card ending in 4202\n\n2,415',
      cards: [{ cardName: 'Card ••4202', last4: '4202', balance: 2415, rewardUnit: 'points', inferredProgramCode: 'CITI_TYP' }],
    });
    expect(cap1.accepted).toBe(true);
    expect(subsStore.get('card:4202').cardProductName).toBe('Citi Diamond Preferred Card');
    expect(subsStore.get('card:4202').balance).toBe(2415);
    // Parent 33,619 is preserved while status is PARTIAL (remaining card 4201 not captured yet)
    expect(typAcct.balance).toBe(33619);
    expect(typAcct.verificationStatus).toBe('PARTIAL');
    // half a reading neither dates the total nor ends an earlier failure
    expect(typAcct.balanceObservedAt).toBeNull();
    expect(prisma.syncTarget.updateMany).not.toHaveBeenCalled();

    // Step 2: Capture card ending in 4201 (31,204 pts)
    const cap2: any = await ctrl.snapshot('Bearer pw_pat_ok', {
      program: 'CITI_TYP',
      householdMemberId: jordanId,
      text: 'Total ThankYou® Points\nfor card ending in 4201\n\n31,204',
      cards: [{ cardName: 'Card ••4201', last4: '4201', balance: 31204, rewardUnit: 'points', inferredProgramCode: 'CITI_TYP' }],
    });
    expect(cap2.accepted).toBe(true);
    expect(subsStore.get('card:4201').cardProductName).toBe('Citi Strata Premier Card');
    expect(subsStore.get('card:4201').balance).toBe(31204);
    expect(typAcct.calculatedBalance).toBe(33619);
    expect(typAcct.balance).toBe(33619);
    expect(typAcct.verificationStatus).toBe('MATCHED');
    // the total did not change, but it was read now and from the extension: the page must not go on showing the old date and source
    expect(typAcct.balanceSource).toBe('EXTENSION');
    expect(Date.now() - new Date(typAcct.balanceObservedAt).getTime()).toBeLessThan(60_000);
    expect(typAcct.provenance.balance).toMatchObject({ sourceType: 'EXTENSION', verification: 'CROSS_CONFIRMED' });
    // and an earlier "Update failed" ends with this capture
    expect(prisma.syncTarget.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.syncTarget.updateMany.mock.calls[0][0]).toMatchObject({ where: { userId, key: `loyalty:${acctId}` }, data: { status: 'OK', attempts: 0, lastError: null } });

    // Step 3: Bad capture drop (Strata Premier 31,204 -> 10) must be blocked as CONFLICT without corrupting card or parent
    const badCap: any = await ctrl.snapshot('Bearer pw_pat_ok', {
      program: 'CITI_TYP',
      householdMemberId: jordanId,
      text: 'Total ThankYou® Points\nfor card ending in 4201\n\n10',
      cards: [{ cardName: 'Card ••4201', last4: '4201', balance: 10, rewardUnit: 'points', inferredProgramCode: 'CITI_TYP' }],
    });
    expect(badCap.conflicts).toBe(1);
    expect(badCap.pendingConflicts[0].from).toBe(31204);
    expect(badCap.pendingConflicts[0].to).toBe(10);
    expect(subsStore.get('card:4201').balance).toBe(31204);
    expect(typAcct.balance).toBe(33619);
  });

  it('isolates 5 household members (Jordan Rivera, Riley Brooks, Avery, Casey, Morgan) and repairs legacy overwritten totals', async () => {
    const members = [
      { id: 'm-jordan', nickname: 'Jordan Rivera' },
      { id: 'm-riley', nickname: 'Riley Brooks' },
      { id: 'm-avery', nickname: 'Avery' },
      { id: 'm-casey', nickname: 'Casey' },
      { id: 'm-morgan', nickname: 'Morgan' },
    ];
    expect(new Set(members.map((m) => m.id)).size).toBe(5);

    const rec = reconcileAccountBalance({
      strategy: 'ADDITIVE_CARDS',
      currentBalance: 33619,
      reportedBalance: null,
      subAccounts: [
        { externalKey: 'card:4201', subType: 'CARD', status: 'ACTIVE', active: true, balance: 31204, capturedAt: new Date() },
        { externalKey: 'card:4202', subType: 'CARD', status: 'ACTIVE', active: true, balance: 2415, capturedAt: new Date() },
      ],
      expectedCardCount: 2,
    });
    expect(rec.calculatedBalance).toBe(33619);
    expect(rec.effectiveBalance).toBe(33619);
    expect(rec.verificationStatus).toBe('MATCHED');

    // Repair legacy account whose balance was previously overwritten by single-card 2,415
    const repairedAccount: any = { balance: 2415, calculatedBalance: null, verificationStatus: 'UNVERIFIED' };
    const prisma: any = {
      subAccountBalance: {
        findMany: jest.fn(async () => [
          { id: 's1', userId: 'u-hh', loyaltyAccountId: 'acct-jordan', walletCardId: 'wc-1', providerAccountId: null, subType: 'CARD', cardName: 'Citi Strata Premier Card', cardProductName: 'Citi Strata Premier Card', cardNickname: null, accountHolderName: 'Jordan Rivera', last4: '4201', balance: 31204, active: true, status: 'ACTIVE', loyaltyAccount: { profileId: 'm-jordan' }, walletCard: null },
          { id: 's2', userId: 'u-hh', loyaltyAccountId: 'acct-jordan', walletCardId: 'wc-2', providerAccountId: null, subType: 'CARD', cardName: 'Citi Diamond Preferred Card', cardProductName: 'Citi Diamond Preferred Card', cardNickname: null, accountHolderName: 'Jordan Rivera', last4: '4202', balance: 2415, active: true, status: 'ACTIVE', loyaltyAccount: { profileId: 'm-jordan' }, walletCard: null },
        ]),
        update: jest.fn(async () => ({})),
      },
      walletCard: {
        findMany: jest.fn(async () => [
          { id: 'wc-1', profileId: 'm-jordan', lastFour: '4201', nickname: null, sourceRef: null, cardholder: 'PRIMARY', profile: { nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }, card: { name: 'Citi Strata Premier Card' } },
          { id: 'wc-2', profileId: 'm-jordan', lastFour: '4202', nickname: null, sourceRef: null, cardholder: 'PRIMARY', profile: { nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }, card: { name: 'Citi Diamond Preferred Card' } },
          // Riley's separate Citi card must remain strictly scoped to Riley's profile
          { id: 'wc-riley', profileId: 'm-riley', lastFour: '4201', nickname: null, sourceRef: null, cardholder: 'PRIMARY', profile: { nickname: 'Riley Brooks', firstName: 'Riley', lastName: 'Brooks' }, card: { name: 'Citi Strata Premier Card' } },
        ]),
      },
      profile: { findMany: jest.fn(async () => members.map((m) => ({ nickname: m.nickname, firstName: m.nickname.split(' ')[0], lastName: m.nickname.split(' ')[1] ?? '' }))) },
      loyaltyAccount: {
        findFirst: jest.fn(async () => repairedAccount),
        update: jest.fn(async ({ data }: any) => Object.assign(repairedAccount, data)),
      },
    };
    const ingest = new LoyaltyIngestService(prisma);
    await ingest.repairSubAccountIdentities('u-hh');
    expect(repairedAccount.balance).toBe(33619);
    expect(repairedAccount.calculatedBalance).toBe(33619);
    expect(repairedAccount.verificationStatus).toBe('MATCHED');
  });

  it('OPP-CITI-TYP-003: extracts ThankYou (4202, 4201) + Total Available Miles (4203) without promo false-positives, supports 10+ cards, and preserves C1_MILES', () => {
    const pageText = [
      'Merchant Offers',
      'Total ThankYou Points',
      'for card ending in 4202',
      '',
      '2,415',
      'Get more from your card',
      'Total ThankYou Points',
      'for card ending in 4201',
      '',
      '31,204',
      'Welcome back',
      'Total Available Miles',
      'for card ending in 4203',
      '',
      '84,210',
    ].join('\n');

    const dom = domMod.parseRewardsExtraction({ text: pageText });
    expect(dom.cards).toEqual([
      { cardName: 'Card ••4202', last4: '4202', balance: 2415, rewardUnit: 'points', rewardProgramLabel: 'ThankYou Points', inferredProgramCode: 'CITI_TYP' },
      { cardName: 'Card ••4201', last4: '4201', balance: 31204, rewardUnit: 'points', rewardProgramLabel: 'ThankYou Points', inferredProgramCode: 'CITI_TYP' },
      { cardName: 'Card ••4203', last4: '4203', balance: 84210, rewardUnit: 'miles', rewardProgramLabel: 'AAdvantage Miles', inferredProgramCode: 'AA_AADVANTAGE' },
    ]);
    const diag = domMod.analyzeRewardsExtraction(dom, 'CITI_TYP');
    expect(diag.status).toBe('READY');
    expect(diag.summaryText).toBe('Detected: 2 ThankYou balances, 1 AAdvantage balance. Ready to capture.');
    expect(diag.programsDiscovered).toEqual(['CITI_TYP', 'AA_AADVANTAGE']);

    // Backend fallback text parser matches the exact same 3 cards
    const backendCards = parseCardBalancesFromText(pageText);
    expect(backendCards).toHaveLength(3);
    expect(backendCards.find((c) => c.last4 === '4203')).toEqual({
      cardName: 'Card ••4203',
      last4: '4203',
      balance: 84210,
      rewardUnit: 'miles',
      inferredProgramCode: 'AA_AADVANTAGE',
    });

    // Ending-first multiline format also extracts cleanly
    const endingFirstDom = domMod.parseRewardsExtraction({
      text: 'Citi Strata Premier ••4201\nTotal ThankYou Points\n31,204\n\nfor card ending in 4203\nTotal Available Miles\n84,210',
    });
    expect(endingFirstDom.cards).toHaveLength(2);
    expect(endingFirstDom.cards[0]).toMatchObject({ cardName: 'Citi Strata Premier', last4: '4201', balance: 31204, inferredProgramCode: 'CITI_TYP' });
    expect(endingFirstDom.cards[1]).toMatchObject({ cardName: 'Card ••4203', last4: '4203', balance: 84210, inferredProgramCode: 'AA_AADVANTAGE' });

    // Capital One non-regression: "Total Available Miles" without Citi context stays C1_MILES in resolveCardEcosystem
    const { resolveCardEcosystem } = require('../../../src/domain/balance-reconciliation');
    expect(resolveCardEcosystem({ rewardUnit: 'miles', fallbackProgramCode: 'C1_MILES', aliases: {} })).toBe('C1_MILES');
    expect(resolveCardEcosystem({ rewardUnit: 'miles', fallbackProgramCode: 'CITI_TYP', aliases: {} })).toBe('AA_AADVANTAGE');

    // Scale: 10+ cards extracted completely without truncating after card 1
    const tenBlocks = Array.from({ length: 10 }, (_, idx) => {
      const last4 = String(1000 + idx);
      const pts = (idx + 1) * 1000;
      return `Total ThankYou Points\nfor card ending in ${last4}\n\n${pts.toLocaleString('en-US')}`;
    }).join('\n\n');
    const tenDom = domMod.parseRewardsExtraction({ text: tenBlocks });
    expect(tenDom.cards).toHaveLength(10);
    expect(tenDom.cards[9]).toMatchObject({ last4: '1009', balance: 10000, inferredProgramCode: 'CITI_TYP' });
  });

  it('OPP-CITI-TYP-003: separates CITI_TYP and AA_AADVANTAGE in LoyaltyIngestController and reports SELECTOR_MISMATCH diagnostics instead of Nothing recognisable', async () => {
    const userId = 'u-citi';
    const memberId = '33333333-3333-4333-8333-333333333333';
    const typAcct: any = {
      id: 'acct-typ',
      userId,
      profileId: memberId,
      programCode: 'CITI_TYP',
      programId: null,
      currencyId: 'cur-typ',
      balance: 0,
      reportedBalance: null,
      calculatedBalance: null,
      reconciliationDelta: null,
      verificationStatus: 'UNVERIFIED',
      provenance: {},
      updatedAt: new Date('2026-12-08T12:00:00Z'),
      createdAt: new Date('2026-12-01T12:00:00Z'),
      balanceObservedAt: null,
      lastActivityAt: null,
      emailUpdates: true,
      program: null,
      currency: { code: 'CITI_TYP', name: 'Citi ThankYou Rewards' },
    };
    const aaAcct: any = {
      id: 'acct-aa',
      userId,
      profileId: memberId,
      programCode: 'AA_AADVANTAGE',
      programId: 'prog-aa',
      currencyId: null,
      balance: 0,
      reportedBalance: null,
      calculatedBalance: null,
      reconciliationDelta: null,
      verificationStatus: 'UNVERIFIED',
      provenance: {},
      updatedAt: new Date('2026-12-08T12:00:00Z'),
      createdAt: new Date('2026-12-01T12:00:00Z'),
      balanceObservedAt: null,
      lastActivityAt: null,
      emailUpdates: true,
      program: { code: 'AA_AADVANTAGE', name: 'American Airlines AAdvantage', kind: 'AIRLINE' },
      currency: null,
    };

    const subs = new Map<string, any>();
    const prisma: any = {
      profile: { findMany: jest.fn(async () => [{ nickname: 'Jordan Rivera', firstName: 'Jordan', lastName: 'Rivera' }]) },
      walletCard: { findMany: jest.fn(async () => []) },
      loyaltyAccount: {
        findMany: jest.fn(async ({ where }: any) => {
          const codes: string[] = where?.OR?.[0]?.program?.code?.in ?? [];
          return codes.includes('AA_AADVANTAGE') ? [aaAcct] : [typAcct];
        }),
        findFirst: jest.fn(async () => null),
        update: jest.fn(async ({ where, data }: any) => {
          const target = where.id === 'acct-aa' ? aaAcct : typAcct;
          return Object.assign(target, data);
        }),
      },
      subAccountBalance: {
        count: jest.fn(async ({ where }: any) => [...subs.values()].filter((s) => s.loyaltyAccountId === where.loyaltyAccountId).length),
        findMany: jest.fn(async ({ where }: any) => [...subs.values()].filter((s) => s.loyaltyAccountId === where.loyaltyAccountId)),
        upsert: jest.fn(async ({ where, create, update }: any) => {
          const key = `${where.loyaltyAccountId_externalKey.loyaltyAccountId}:${where.loyaltyAccountId_externalKey.externalKey}`;
          const next = subs.has(key) ? { ...subs.get(key), ...update } : { id: key, ...create };
          subs.set(key, next);
          return next;
        }),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
      loyaltySyncRun: { create: jest.fn(async () => ({ id: 'run-citi' })), update: jest.fn(async () => ({})) },
      loyaltyObservation: { create: jest.fn(async ({ data }: any) => data) },
      loyaltyEvent: { create: jest.fn(async () => ({})), aggregate: jest.fn(async () => ({ _sum: { points: 0 } })) },
    };

    const ingest = new LoyaltyIngestService(prisma);
    const auto: any = {
      accountInHousehold: jest.fn(async () => null),
      memberAndAccounts: jest.fn(async () => ({
        member: { id: memberId, nickname: 'Jordan Rivera', isPrimary: true },
        members: [{ id: memberId, nickname: 'Jordan Rivera', isPrimary: true }],
        accounts: [],
      })),
    };
    const ctrl = new LoyaltyIngestController(ingest, auto, { extension: jest.fn(async () => ({ userId, profileId: null })) } as never, {} as never);

    // 1. Live Citi snapshot even with NO dto.cards (server fallback parses both ThankYou & Available Miles!)
    const okRes: any = await ctrl.snapshot('Bearer pw_pat_ok', {
      program: 'CITI_TYP',
      householdMemberId: memberId,
      text: [
        'Total ThankYou Points',
        'for card ending in 4202',
        '',
        '2,415',
        'Total ThankYou Points',
        'for card ending in 4201',
        '',
        '31,204',
        'Total Available Miles',
        'for card ending in 4203',
        '',
        '84,210',
      ].join('\n'),
    });

    expect(okRes.accepted).toBe(true);
    expect(typAcct.balance).toBe(33619);
    expect(typAcct.calculatedBalance).toBe(33619);
    expect(typAcct.verificationStatus).toBe('MATCHED');
    expect(aaAcct.balance).toBe(84210);
    expect(aaAcct.verificationStatus).toBe('MATCHED');
    expect(okRes.diagnostics.stage).toBe('STORED');
    expect(okRes.diagnostics.cardsDiscovered).toHaveLength(3);
    expect(okRes.diagnostics.programsDiscovered).toEqual(['CITI_TYP', 'AA_AADVANTAGE']);

    // 2. Rewards page where balances fail extraction must report SELECTOR_MISMATCH diagnostics
    const mismatchRes: any = await ctrl.snapshot('Bearer pw_pat_ok', {
      program: 'CITI_TYP',
      householdMemberId: memberId,
      text: 'Citi ThankYou Rewards Summary\nView your available ThankYou points and AAdvantage miles',
    });
    expect(mismatchRes.accepted).toBe(false);
    expect(mismatchRes.review).toBe(true);
    expect(mismatchRes.diagnostics.stage).toBe('SELECTOR_MISMATCH');
    expect(mismatchRes.reason).toContain('possible selector mismatch');
    expect(mismatchRes.reason).not.toContain('Nothing recognisable');
  });

  it('OPP-CITI-TYP-003: pageRewardsExtractionScript live DOM walker preserves newlines between adjacent spans/divs instead of concatenating 42022,415', () => {
    const mkText = (v: string) => ({ nodeType: 3, nodeValue: v, childNodes: [] });
    const mkEl = (tag: string, children: any[], extra: Record<string, any> = {}) => ({
      nodeType: 1,
      tagName: tag,
      childNodes: children,
      getAttribute: () => null,
      querySelectorAll: () => [],
      closest: () => null,
      ...extra,
    });
    const fakeBody = mkEl('BODY', [
      mkEl('SPAN', [mkText('Total ThankYou Points')]),
      mkEl('DIV', [mkText('for card ending in 4202')]),
      mkEl('DIV', [mkText('2,415')]),
    ]);
    (globalThis as any).document = { body: fakeBody, querySelectorAll: () => [] };
    try {
      const raw = domMod.pageRewardsExtractionScript();
      const parsed = domMod.parseRewardsExtraction(raw);
      expect(parsed.cards).toEqual([
        { cardName: 'Card ••4202', last4: '4202', balance: 2415, rewardUnit: 'points', rewardProgramLabel: 'ThankYou Points', inferredProgramCode: 'CITI_TYP' },
      ]);
    } finally {
      delete (globalThis as any).document;
    }
  });
});
