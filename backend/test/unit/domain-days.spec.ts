import { niceDay } from '../../src/domain/dates';
import { toExecItem } from '../../src/domain/cos-score';
import { upcomingRenewals } from '../../src/domain/insights';

const now = new Date('2026-12-28T21:00:00Z');

describe('days people read', () => {
  it('writes a day the way people do, whatever the time zone or the input', () => {
    expect(niceDay('2026-12-31')).toBe('Dec 31, 2026');
    expect(niceDay(new Date('2027-01-01T00:00:00Z'))).toBe('Jan 1, 2027');
  });

  const item = (kind: string, daysLeft: number) =>
    toExecItem({ id: 'x', lens: 'BENEFIT', horizon: 'WEEK', priority: 1, title: '', recommendation: '', reason: '', evidence: [], expectedValueCents: 1000, assumptions: [], risks: [], confidence: 80, factors: [], href: '/', facts: { kind, subject: 's', daysLeft }, calls: [] } as never, now);

  it("a credit's deadline is its last usable day, not the day after", () => {
    // four days left on December 28 are the 28th to the 31st
    expect(item('CREDIT_UNUSED', 4).deadline).toBe('2026-12-31');
    expect(item('CREDIT_UNUSED', 1).deadline).toBe('2026-12-28');
    // an offer that ends in four days ends on that day
    expect(item('OFFER_ACTIVATE', 4).deadline).toBe('2027-01-01');
  });

  it('a renewal is as many days away as the calendar says, also when the opening date carries a time', () => {
    const card = (approvedAt: string) => ({ id: 'c', status: 'APPROVED', approvedAt: new Date(approvedAt), nickname: null, card: { name: 'Card', annualFeeCents: 9500 } }) as never;
    expect(upcomingRenewals([card('2026-01-10T00:00:00Z')], now, 60)[0].daysUntil).toBe(13);
    expect(upcomingRenewals([card('2026-01-10T20:55:00Z')], now, 60)[0].daysUntil).toBe(13);
  });
});
