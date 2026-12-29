import { yearSegments } from '../../../src/domain/benefits';

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const now = new Date('2026-10-14T15:00:00Z');
const run = (s: object, anchor: Date | null, usage: Record<string, number> = {}) =>
  yearSegments({ basis: 'CALENDAR', amountPerPeriodCents: 1000, ...s } as never, anchor, now, new Map(Object.entries(usage).map(([k, v]) => [d(k).toISOString(), v])));

describe('the calendar year of a credit', () => {
  it('monthly: used, missed, open and later months', () => {
    const r = run({ period: 'MONTHLY' }, null, { '2026-01-01': 1000, '2026-03-01': 400, '2026-10-01': 250 });
    expect(r.map((x) => x.state)).toEqual(['USED', ...Array(8).fill('MISSED'), 'OPEN', 'LATER', 'LATER']);
    expect([r[2].usedCents, r[9].usedCents]).toEqual([400, 250]);
  });
  it('a cardmember year shows the end of the last one and the start of this one', () => {
    const r = run({ period: 'ANNUAL', basis: 'CARDMEMBER_YEAR' }, d('2024-03-02'), { '2025-03-02': 1000 });
    expect(r.map((x) => [x.start.toISOString().slice(0, 10), x.end.toISOString().slice(0, 10), x.state])).toEqual([['2025-03-02', '2026-03-02', 'USED'], ['2026-03-02', '2027-03-02', 'OPEN']]);
  });
  it('nothing is missed before the card was opened', () => {
    const r = run({ period: 'QUARTERLY' }, d('2026-05-10'));
    expect(r.map((x) => x.state)).toEqual(['MISSED', 'MISSED', 'OPEN']);
  });
  it('several years and once only are one long period', () => {
    expect(run({ period: 'MULTI_YEAR', periodMonths: 48 }, d('2025-02-01'))).toHaveLength(1);
    expect(run({ period: 'ONE_TIME', expiresOn: d('2026-12-01') }, d('2025-02-01'))).toHaveLength(1);
  });
  it('one use never counts for more than its period', () => {
    expect(run({ period: 'ANNUAL' }, null, { '2026-01-01': 5000 })[0]).toMatchObject({ usedCents: 1000, state: 'USED' });
  });
});
