import { bareUnitBalance, parseLoyaltyText, programByCode } from '../../../src/domain/loyalty-email';
import { maskedRewardLines } from '../../../../extension-common/src/loyalty-dom';

const c1 = programByCode('C1_MILES');
const at = new Date('2026-12-29T12:00:00Z');
const balance = (text: string, subject = '') => parseLoyaltyText(c1, subject, text, at).observations.find((o) => o.field === 'balance')?.value;

describe('a page that shows only a number of miles', () => {
  it.each([
    ['number and unit on one line', 'Venture X\n...1111\n12,345 miles\nRedeem', 12_345],
    ['number and unit on two lines', 'Rewards\n12,345\nMiles\nRedeem', 12_345],
    ['number under its heading', 'Your rewards\n12,345\nView details', 12_345],
    ['the same number twice', '12,345 miles\nSummary\n12,345 rewards miles', 12_345],
    ['purchases listed below are not the balance', '12,345 miles\nRecent activity\n240 miles\n1,500 miles', 12_345],
    ['a label still wins', '500 miles\nRedeem\nAvailable miles: 12,345', 12_345],
  ])('%s', (_, text, expected) => expect(balance(text)).toBe(expected));

  it.each([
    ['advertising', 'Earn\n75,000 miles\nwhen you spend $4,000'],
    ['advertising after the number', '75,000\nmiles\nbonus after 3 months'],
    ['two different numbers', '12,345 miles\n6,000 miles'],
    ['a rate', '10X miles\n2 miles\nper dollar'],
    ['money', '$12,345\nCurrent balance due'],
    ['a sentence', 'Flights from 25,000 miles each way'],
  ])('nothing is guessed: %s', (_, text) => expect(bareUnitBalance('miles', text)).toBeNull());

  it('never applies to an email', () => expect(balance('12,345 miles\nView offer', 'Your December update')).toBeUndefined());
});

it('the debug lines hide every digit and leave out names', () => {
  const lines = maskedRewardLines('Hi, Jordan Rivera\nCapital One Rewards\n12,345\nmiles\nVenture X ...1111\nPay $123.45');
  expect(lines).toEqual(['Capital One Rewards', '##,###', 'miles']);
});
