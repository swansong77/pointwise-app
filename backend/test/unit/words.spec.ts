import { counted, greetingAt, offerText, withUnit } from '../../src/domain/words';

describe('sentences people read', () => {
  it('counts: one day, several days', () => {
    expect([counted(1, 'day'), counted(2, 'day'), counted(1200, 'point'), counted(null, 'day'), counted(2, 'entry', 'entries')]).toEqual(['1 day', '2 days', '1,200 points', '0 days', '2 entries']);
  });
  it('does not repeat a unit the program is named after', () => {
    expect([withUnit('Sky Club Miles', 'miles'), withUnit('Harbor Hotels', 'points'), withUnit('Milestone', 'miles')]).toEqual(['Sky Club Miles', 'Harbor Hotels points', 'Milestone miles']);
  });
  it('greets by the hour', () => {
    const at = (h: number) => greetingAt(new Date(2026, 11, 28, h, 25));
    expect([at(8), at(12), at(16), at(18), at(23)]).toEqual(['Good morning', 'Good afternoon', 'Good afternoon', 'Good evening', 'Good evening']);
  });
  it.each([
    ['Hilton: Spend $500, get $100 back, expires 01/07/2027', 'Hilton', 'Spend $500, get $100 back'],
    ['Uber Eats - 10% back up to $20 - ends 12/31/2026', 'Uber Eats', '10% back up to $20'],
    ['Get $5 back at Starbucks', 'Starbucks', 'Get $5 back at Starbucks'],
    ['Best Buy: expires 01/01/2027', 'Best Buy', 'Best Buy: expires 01/01/2027'],
  ])('%s', (raw, merchant, text) => expect(offerText(raw, merchant)).toBe(text));
});
