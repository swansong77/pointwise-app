import { existsSync } from 'fs';
import { join } from 'path';

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
const commonPath = join(__dirname, '../../../../extension-common/src');
const compPath = join(__dirname, '../../../../extension-companion/src');
const present = existsSync(join(commonPath, 'loyalty-dom.ts')) && existsSync(join(compPath, 'view-model.ts'));
const maybe = present ? describe : describe.skip;

maybe('OPP-CHASE-UR-001: extension multi-card extraction & dual site detection', () => {
  const domMod: any = present ? require(join(commonPath, 'loyalty-dom')) : {};
  const vmMod: any = present ? require(join(compPath, 'view-model')) : {};
  const { PROGRAMS = [] } = present ? require(join(compPath, 'programs.generated')) : {};
  const { ISSUERS = [] } = present ? require(join(compPath, 'issuers.generated')) : {};
  const { MERCHANTS = [] } = present ? require(join(compPath, 'merchants.generated')) : {};

  it('extracts all Chase card balances from switcher + tiles and ignores negative/dollar numbers', () => {
    const ext = domMod.parseRewardsExtraction({
      text: [
        'Current statement balance: $2,450.00',
        'Adjustment points -194,500',
        'Total available points: 195,500',
        'Earn 60,000 bonus points after you spend $4,000',
      ].join('\n'),
      switcherLabels: [
        'Chase Sapphire Reserve (...4302) 98,450 pts',
        'Chase Freedom (...4303) 17,305 pts',
        'Chase Freedom (...4301) 11,985 pts',
        'Ink Business Unlimited (...4304) 46,120 pts',
        'Ink Business Preferred (...4305) 21,640 pts',
      ],
      selectedSwitcherLabel: 'Chase Sapphire Reserve (...4302) 98,450 pts',
    });

    expect(ext.hasCardSwitcher).toBe(true);
    expect(ext.selectedCardLast4).toBe('4302');
    expect(ext.reportedTotal).toBe(195500);
    expect(ext.cards).toEqual([
      { cardName: 'Chase Sapphire Reserve', last4: '4302', balance: 98450, isSelectedCard: true },
      { cardName: 'Chase Freedom', last4: '4303', balance: 17305 },
      { cardName: 'Chase Freedom', last4: '4301', balance: 11985 },
      { cardName: 'Ink Business Unlimited', last4: '4304', balance: 46120 },
      { cardName: 'Ink Business Preferred', last4: '4305', balance: 21640 },
    ]);
  });

  it('extracts mixed Citi ThankYou + AAdvantage cards, infers distinct ecosystems, and rejects non-card noise', () => {
    const ext = domMod.parseRewardsExtraction({
      text: [
        'Hi, Alex',
        'Total available points: 117,829',
        'Earn 75,000 bonus miles with AAdvantage',
      ].join('\n'),
      tileSnippets: [
        'Citi Strata Premier Card ••4201 — 31,204 ThankYou Points',
        'Citi / AAdvantage Platinum Select ••4203 — 84,210 AAdvantage Miles',
        'Citi Diamond Preferred ••4202 — 2,415 ThankYou Points',
        'Total ••0000 99,999 points',
      ],
    });

    // Blind generic total must be suppressed when card tiles span both CITI_TYP and AA_AADVANTAGE
    expect(ext.reportedTotal).toBeUndefined();
    expect(ext.ecosystems).toEqual(['CITI_TYP', 'AA_AADVANTAGE']);
    expect(ext.cards).toEqual([
      {
        cardName: 'Citi Strata Premier Card',
        last4: '4201',
        balance: 31204,
        rewardUnit: 'points',
        rewardProgramLabel: 'ThankYou Points',
        inferredProgramCode: 'CITI_TYP',
      },
      {
        cardName: 'Citi / AAdvantage Platinum Select',
        last4: '4203',
        balance: 84210,
        rewardUnit: 'miles',
        rewardProgramLabel: 'AAdvantage Miles',
        inferredProgramCode: 'AA_AADVANTAGE',
      },
      {
        cardName: 'Citi Diamond Preferred',
        last4: '4202',
        balance: 2415,
        rewardUnit: 'points',
        rewardProgramLabel: 'ThankYou Points',
        inferredProgramCode: 'CITI_TYP',
      },
    ]);
  });

  it('detectSiteContext surfaces loyalty program alongside issuer on Chase, Citi, Amex, Capital One, WF, and Bilt', () => {
    const cases: Array<[string, string, boolean]> = [
      ['https://ultimaterewardspoints.chase.com/home', 'CHASE_UR', true],
      ['https://secure.chase.com/web/auth/dashboard', 'CHASE_UR', false],
      ['https://online.citi.com/US/ag/rewards-summary', 'CITI_TYP', true],
      ['https://global.americanexpress.com/rewards', 'AMEX_MR', true],
      ['https://myaccounts.capitalone.com/rewards', 'C1_MILES', true],
      ['https://www.wellsfargorewards.com/account', 'WF_REWARDS', true],
      ['https://www.bilt.com/account/points', 'BILT_POINTS', true],
    ];
    for (const [url, expectedProg, expectedPrefer] of cases) {
      const ctx = vmMod.detectSiteContext(url, ISSUERS, PROGRAMS, MERCHANTS, []);
      if (ctx.kind === 'issuer') {
        expect(ctx.program?.code).toBe(expectedProg);
        expect(Boolean(ctx.preferLoyalty)).toBe(expectedPrefer);
      } else {
        expect(ctx.kind).toBe('program');
        expect(ctx.program.code).toBe(expectedProg);
      }
    }
  });
});
