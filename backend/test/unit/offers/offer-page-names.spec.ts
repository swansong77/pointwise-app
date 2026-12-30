import { parseOfferPage } from '../../../src/domain/offer-page';

/** Names a real reading got wrong: a restriction, a page button or a small print line taken for the store. */
const names = (issuerCode: string, lines: string[]) => parseOfferPage(lines.join('\n'), { issuerCode, offersPage: true }).offers.map((o) => [o.merchantText, o.terms]);

describe('store names on offers pages', () => {
  it('Chase: a restriction is never the store, before or after the terms', () => {
    expect(names('CHASE', ['Chase Offers', 'Potbelly', 'Use in-store only', '7% cash back', 'Lube Example', 'Use only at 12 Example Road', '5% cash back', 'Moen', '10% cash back', 'Use online only', 'eBay', '5% cash back'])).toEqual([
      ['Potbelly', '7% cash back'], ['Lube Example', '5% cash back'], ['Moen', '10% cash back'], ['eBay', '5% cash back'],
    ]);
  });
  it('one store with two addresses stays two offers', () => {
    const r = parseOfferPage(['Lube Example', 'Use only at 1 First Rd', '5% cash back', 'Lube Example', 'Use only at 2 Second Rd', '5% cash back'].join('\n'), { issuerCode: 'CHASE', offersPage: true });
    expect(new Set(r.offers.map((o) => o.raw)).size).toBe(2);
  });
  it('page buttons and badges are no stores', () => {
    expect(names('CHASE', ['More categories', 'HSN', '10% cash back', 'Go to website', 'Faire', '30% cash back', 'Exclusive', 'New York Magazine', '$40 cash back']).map((x) => x[0])).toEqual(['HSN', 'Faire', 'New York Magazine']);
  });
  it('Capital One: small print and a slogan', () => {
    expect(names('CAPITAL_ONE', ['Example Meals', 'Terms apply.', 'Get $20 off first 3 orders', "Shop now at Macy's!", '20% off favorites']).map((x) => x[0])).toEqual(['Example Meals', "Macy's"]);
  });
  it('a store that begins like a restriction keeps its name', () => {
    expect(names('CHASE', ['Good Eggs', '10% cash back', 'Available Light Co', '5% cash back']).map((x) => x[0])).toEqual(['Good Eggs', 'Available Light Co']);
  });
});
