import { matchOwnPage, parseOfferPage } from '../../../src/domain/offer-page';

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

describe("Chase: an offer's own page, and lines that are no store", () => {
  const read = (lines: string[]) => parseOfferPage(lines.join('\n'), { issuerCode: 'CHASE', offersPage: true });
  const own = ['100% cash back', 'On a subscription purchase', '19 days left', 'Offer details', 'Earn 10% cash back on all of your Moen purchases, until a $50.00 cash back maximum is reached.', 'Added to card', 'Shop now', 'Funko', '20% cash back'];
  it('the own page is no store called "Offer details"', () => {
    const r = read(own);
    expect(r.offers.map((o) => [o.merchantText, o.enrolled])).toEqual([['Funko', false]]);
    expect(r.ownPage).toMatchObject({ enrolled: true });
    expect(read(own.filter((l) => l !== 'Added to card')).ownPage).toMatchObject({ enrolled: false });
    expect(read(['Moen', '10% cash back']).ownPage).toBeNull();
  });
  it('finds the offer it is about', () => {
    const o = (id: string, merchantText: string, terms: string, day = 1) => ({ id, merchantText, terms, title: `${merchantText}: ${terms}`, lastSeenAt: new Date(Date.UTC(2026, 0, day)) });
    const page = { terms: 'Earn 10% cash back on your Uber Eats purchase when you spend $5 or more', enrolled: true };
    expect(matchOwnPage(page, [o('a', 'Uber', '10% cash back'), o('b', 'Uber Eats', '10% cash back'), o('c', 'Uber Eats', '10% cash back', 5), o('d', 'Uber Eats', '15% cash back', 9)])?.id).toBe('c');
    expect(matchOwnPage(page, [o('a', 'Uber Eats', '$10 cash back')])).toBeNull();
    expect(matchOwnPage(page, [o('a', 'Moen', '10% cash back')])).toBeNull();
  });
  it('card and page labels are no stores; the store on the next line keeps its terms', () => {
    expect(read(['New offers loaded', 'Etsy8% cash back', 'Pay with Freedom (...0000)', 'Lyft10% cash back', 'See more offers', 'Disney+15% cash back']).offers.map((o) => [o.merchantText, o.terms])).toEqual([['Etsy', '8% cash back'], ['Lyft', '10% cash back'], ['Disney+', '15% cash back']]);
  });
  it("another store's line inside an offer is its own offer; a tagline is not", () => {
    expect(read(["Ollie's Bargain Outlet", 'YouTube Channel Memberships100% cash back', '5% cash back', 'Fubo', 'Live TV + Sports40% cash back', 'Funko', '20% cash back']).offers.map((o) => [o.merchantText, o.percent])).toEqual([['YouTube Channel Memberships', 100], ["Ollie's Bargain Outlet", 5], ['Fubo', 40], ['Funko', 20]]);
  });
});
