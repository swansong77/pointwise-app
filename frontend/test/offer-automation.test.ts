import { describe, expect, it } from 'vitest';
import { actionable, approveSummary, centsText, decisionPhrase, describeRule, dollarsToCents, progressLine, RULE_EXAMPLES, scoreTone, syncFinished } from '@/lib/offer-automation';
import { checkPage, hostMatches, issuerForHost, joinFrames, lastDigits, normalizeServer, pageAddScript, pageTextScript, sha256Hex, statementLinksScript, tokenLooksValid, trimText } from '../../extension-offers/src/capture';
import { pageAddScript as companionAdd, pageTextScript as companionText } from '../../extension-companion/src/cards-capture';
import { joinViews, pageGuideScript } from '../../extension-companion/src/guide';
import { addSummary, forCard, groupOffers, maskedOfferLines, offerBanks, offersRead, pressNote } from '../../extension-companion/src/view-model';
import { ISSUERS } from '../../extension-offers/src/issuers.generated';

describe('offer automation helpers', () => {
  it('names the decision for a score', () => {
    expect(decisionPhrase(98)).toBe('Should Prioritize');
    expect(decisionPhrase(70)).toBe('Should Add');
    expect(decisionPhrase(40)).toBe('Should Review');
    expect(decisionPhrase(15)).toBe('Should Ignore');
    expect(decisionPhrase(null)).toBe('Not Scored');
    expect(scoreTone(90)).toBe('green');
    expect(scoreTone(40)).toBe('amber');
    expect(scoreTone(10)).toBe('slate');
    expect(scoreTone(null)).toBe('slate');
  });

  it('parses dollars into cents and back', () => {
    expect(dollarsToCents('$25')).toBe(2500);
    expect(dollarsToCents('1,200.50')).toBe(120050);
    expect(dollarsToCents('abc')).toBeNull();
    expect(dollarsToCents('1.234')).toBeNull();
    expect(centsText('2500')).toBe('$25.00');
    expect(centsText('travel')).toBe('travel');
  });

  it('describes rules in plain words', () => {
    expect(describeRule({ kind: 'ALWAYS', matcher: 'MERCHANT', matcherValue: 'Hilton' })).toBe('Always add offers from Hilton');
    expect(describeRule({ kind: 'NEVER', matcher: 'CATEGORY', matcherValue: 'gambling' })).toBe('Never add gambling offers');
    expect(describeRule({ kind: 'ALWAYS', matcher: 'MIN_VALUE', matcherValue: '2500' })).toBe('Always add offers worth $25.00 or more');
    expect(describeRule({ kind: 'ALWAYS', matcher: 'OFFER_TYPE', matcherValue: 'STATEMENT_CREDIT' })).toBe('Always add statement credit offers');
    expect(describeRule({ kind: 'NEVER', matcher: 'KEYWORD', matcherValue: 'lottery' })).toBe('Never add offers mentioning “lottery”');
    expect(describeRule({ kind: 'ALWAYS', matcher: 'SPEND_HISTORY', matcherValue: '' })).toMatch(/already spend/);
    expect(RULE_EXAMPLES.map((r) => r.label)).toEqual(expect.arrayContaining(['Always Add Hilton Offers', 'Never Add Gambling Offers', 'Never Add Crypto Offers', 'Never Add Subscription Offers', 'Always Add Offers Over $25']));
  });

  it('knows when a sync is finished and what can be added', () => {
    expect(syncFinished(undefined)).toBe(true);
    expect(syncFinished({ runs: [], done: false })).toBe(false);
    expect(progressLine({ processed: 2, found: 14, added: 3, errors: 1, warnings: 0 }, 3)).toBe('2 of 3 accounts processed · 14 offers found · 3 added · 1 error · 0 warnings');
    expect(actionable({ status: 'AVAILABLE', decision: 'RECOMMENDED' })).toBe(true);
    expect(actionable({ status: 'AVAILABLE', decision: 'IGNORED' })).toBe(false);
    expect(actionable({ status: 'ENROLLED', decision: 'ENROLLED' })).toBe(false);
  });
});

describe('Cards extension helpers (offers, statements)', () => {
  it('matches issuer domains and subdomains only', () => {
    expect(hostMatches('www.chase.com', ['chase.com'])).toBe(true);
    expect(hostMatches('secure.bankofamerica.com', ['bankofamerica.com'])).toBe(true);
    expect(hostMatches('chase.com.evil.test', ['chase.com'])).toBe(false);
    expect(hostMatches('notchase.com', ['chase.com'])).toBe(false);
    expect(issuerForHost('global.americanexpress.com', ISSUERS)?.name).toBe('American Express');
    expect(issuerForHost('onlinebanking.53.com', ISSUERS)?.code).toBe('FIFTH_THIRD');
    expect(issuerForHost('example.com', ISSUERS)).toBeNull();
    expect(ISSUERS.length).toBeGreaterThanOrEqual(39);
  });

  it('only reads secure pages on a known bank, and keeps statement links off where the terms forbid scripts', () => {
    expect(checkPage('https://secure.chase.com/offers', ISSUERS)).toMatchObject({ ok: true });
    const chase = checkPage('https://www.chase.com/x', ISSUERS);
    expect(chase.ok && chase.issuer.scripted).toBe(false);
    if (chase.ok) expect(chase.issuer.termsNote.length).toBeGreaterThan(20);
    expect(checkPage('http://www.chase.com/', ISSUERS)).toMatchObject({ ok: false });
    expect(checkPage('https://example.com/', ISSUERS)).toMatchObject({ ok: false });
    expect(checkPage('not a url', ISSUERS)).toMatchObject({ ok: false });
  });

  it('accepts https servers (and http only on this computer or the home network) and plausible tokens', () => {
    expect(normalizeServer('https://pointwise.example/anything')).toBe('https://pointwise.example');
    expect(normalizeServer('http://localhost:4000/x')).toBe('http://localhost:4000');
    expect(normalizeServer('http://192.168.1.20:3000/x')).toBe('http://192.168.1.20:3000');
    expect(normalizeServer('http://pointwise.example')).toBeNull();
    expect(normalizeServer('nonsense')).toBeNull();
    expect(tokenLooksValid('pw_pat_' + 'a'.repeat(30))).toBe(true);
    expect(tokenLooksValid('pw_pat_short')).toBe(false);
    expect(tokenLooksValid('other_' + 'a'.repeat(30))).toBe(false);
  });

  it('trims and hashes page text, and masks card numbers', async () => {
    expect(trimText('  a  b \n\n  c  ')).toBe('a b\nc');
    expect(trimText('x'.repeat(70_000))).toHaveLength(60_000);
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(lastDigits('4111 1111 1111 1234')).toBe('11234');
    expect(lastDigits('')).toBeNull();
  });

  it('lists only links that look like statements, reading text and addresses but no fields', () => {
    document.body.innerHTML = `
      <table><tr><td>Nov 30, 2026</td><td><a href="https://bank.example/st/11">Download</a></td></tr></table>
      <a href="https://bank.example/st/10.pdf">Statement Oct 31, 2026</a>
      <a href="https://bank.example/rewards">Rewards</a>
      <a href="http://bank.example/st/9.pdf">Statement (insecure)</a>
      <input value="Statement 1234567890">`;
    const links = statementLinksScript();
    expect(links.map((l) => l.href)).toEqual(['https://bank.example/st/11', 'https://bank.example/st/10.pdf']);
    expect(links[0].label).toContain('Nov 30, 2026');
    expect(JSON.stringify(links)).not.toContain('1234567890');
  });

  it('reads visible text only: no form fields, scripts or passwords', () => {
    document.body.innerHTML = '<div>Hilton: Spend $500, get $100 back</div><input type="password" value="hunter2"><script>secret()</script><textarea>private</textarea>';
    const text = pageTextScript().text;
    expect(text).toContain('Hilton');
    expect(text).not.toContain('hunter2');
    expect(text).not.toContain('secret');
    expect(text).not.toContain('private');
  });

  it('reads one element per line, open shadow roots and collapsed accordion panels, but nothing else hidden', () => {
    document.body.innerHTML = `
      <section><h3>$300 Digital Entertainment Credit</h3><div>Earned this Year: $275</div><span>$0 Earned Dec</span></section>
      <button aria-expanded="false" aria-controls="more">Show more</button><div id="more" style="display:none"><p>$120 Uber One Credit</p><p>$109 Earned</p></div>
      <div style="display:none">Hidden promo $999</div>
      <amex-card id="host"></amex-card>`;
    const root = document.getElementById('host')!.attachShadow({ mode: 'open' });
    root.innerHTML = '<div>Shake Shack</div><div>Earn 10% back on purchases, up to a total of $4</div><div>Expires 12/20/26</div>';
    const r = pageTextScript();
    const lines = r.text.split('\n');
    expect(lines).toEqual(expect.arrayContaining(['$300 Digital Entertainment Credit', 'Earned this Year: $275', '$0 Earned Dec', '$109 Earned', 'Shake Shack', 'Expires 12/20/26']));
    expect(r.text).not.toContain('Hidden promo');
    expect(r).toMatchObject({ shadowRoots: 1, collapsed: 1 });
  });

  it('reads amounts and words laid out as separate boxes as separate words', () => {
    document.body.innerHTML = '<div><span style="display:inline-block">$0</span><span style="display:inline-block">Earned</span><span style="display:inline-block">Dec</span></div><div><span style="display:inline-flex">$25</span><span style="display:inline-flex">To Go</span></div><div><b>Door</b>Dash</div>';
    expect(pageTextScript().text.split('\n')).toEqual(['$0 Earned Dec', '$25 To Go', 'DoorDash']);
  });

  it("reads an account picker's chosen card only, never its other options", () => {
    document.body.innerHTML = '<label>Card</label><select><option>Sapphire Reserve (...4321)</option><option selected>Freedom Unlimited (...5678)</option></select><div>Chase Offers</div>';
    const text = pageTextScript().text;
    expect(text).toContain('Freedom Unlimited (...5678)');
    expect(text).not.toContain('4321');
  });

  it("keeps only frames on the bank's own domains, top frame first", () => {
    const f = (host: string, text: string) => ({ text, host, path: '/benefits', shadowRoots: 0, collapsed: 1 });
    const j = joinFrames([f('global.americanexpress.com', 'top'), f('ads.example.com', 'ad'), undefined, f('www.americanexpress.com', 'tracker')], ['americanexpress.com']);
    expect(j).toEqual({ text: 'top\ntracker', path: '/benefits', facts: { frames: 2, shadowRoots: 0, collapsed: 2, textLength: 11 } });
  });

  it('presses only the Add button of the approved offer and reports the rest', () => {
    document.body.innerHTML = `
      <section><p>Hilton - Spend $500, get $100</p><button id="h">Add to Card</button></section>
      <section><p>Corner Coffee - $2 back</p><button id="c">Add to Card</button></section>
      <section><p>Marriott - $50 back</p><button id="m">Added</button></section>
      <section><p>Twin Shop - $5</p><button>Add</button></section><section><p>Twin Shop - $9</p><button>Add</button></section>`;
    const clicked: string[] = [];
    document.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => clicked.push(b.id || b.parentElement!.textContent!.slice(0, 8))));
    const r = pageAddScript([
      { externalId: 'a', cardKey: 'k', merchantText: 'Hilton' },
      { externalId: 'b', cardKey: 'k', merchantText: 'Marriott' },
      { externalId: 'c', cardKey: 'k', merchantText: 'Nowhere' },
      { externalId: 'd', cardKey: 'k', merchantText: 'Twin Shop' },
      { externalId: 'e', cardKey: 'k', merchantText: ' ' },
    ]);
    expect(r.map((x) => x.outcome)).toEqual(['SUCCESS', 'ALREADY_ADDED', 'FAILURE', 'FAILURE', 'FAILURE']);
    expect(clicked).toEqual(['h']);
    expect(r[3].message).toMatch(/More than one/);
    expect(r[2].message).toMatch(/not found/);
  });
});

describe('BenefitSync gap refusal', () => {
  it('offers "sync anyway" only when BenefitSync refused because of its minimum gap', async () => {
    const { gapRefusal } = await import('../src/lib/offer-automation');
    expect(gapRefusal({ accountId: 'a', remote: { status: 'SKIPPED', decision: 'last sync 7.0 h ago (minimum 12 h)' } })).toBe(true);
    expect(gapRefusal({ accountId: 'a', remote: { status: 'SKIPPED', decision: 'backing off until 2026-12-01T02:26:53Z' } })).toBe(false);
    // BenefitSync says a back-off after an outage may be overridden
    expect(gapRefusal({ accountId: 'a', remote: { status: 'SKIPPED', decision: 'backing off until 2026-12-01T02:26:53Z (the site was not available)', overridable: true } })).toBe(true);
    expect(gapRefusal({ accountId: 'a', remote: { status: 'SKIPPED', decision: '1 syncs today (cap 1)' } })).toBe(false);
    expect(gapRefusal({ accountId: 'a', remote: { status: 'OK', decision: 'reusing session' } })).toBe(false);
    expect(gapRefusal({ accountId: null, remote: { status: 'SKIPPED', decision: 'last sync 1 h ago (minimum 12 h)' } })).toBe(false);
    expect(gapRefusal({ accountId: 'a', remote: null })).toBe(false);
  });
});

describe('adding offers from PointWise Companion', () => {
  const req = (merchantText: string, externalId = merchantText) => ({ externalId, cardKey: 'c', merchantText });
  const page = (names: string[]) => {
    document.body.innerHTML = names.map((n) => `<div class="offer"><p>${n}</p><p>Spend $50, get $10 back</p><button>Add to Card</button></div>`).join('');
  };

  it('finds a store whose name the page writes with a mark or a curly apostrophe', () => {
    page(['Macy\u2019s\u00ae', 'Best  Buy']);
    expect(companionAdd([req("Macy's"), req('Best Buy')]).map((r) => r.outcome)).toEqual(['SUCCESS', 'SUCCESS']);
  });

  it('checking presses nothing and says which offers still have their Add button', () => {
    page(['Hilton', 'Avis']);
    let presses = 0;
    document.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { presses += 1; }));
    document.querySelector('.offer')!.remove(); // the bank took Hilton off the list
    expect(companionAdd([req('Hilton'), req('Avis')], true).map((r) => r.outcome)).toEqual(['SUCCESS', 'FAILURE']);
    expect(presses).toBe(0);
  });

  it.each([
    ['American Express', 'Add to Card'], ['Citi', 'Enroll in offer'], ['Bank of America', 'Select deal'], ['Wells Fargo', 'Activate'], ['U.S. Bank', 'Activate deal'], ['an icon', '+'],
  ])('presses the button of %s: %s', (_bank, text) => {
    page(['Hilton']);
    const b = document.querySelector('button')!;
    b.textContent = text;
    let presses = 0;
    b.addEventListener('click', () => { presses += 1; });
    expect(companionAdd([req('Hilton')])[0].outcome).toBe('SUCCESS');
    expect(presses).toBe(1);
  });

  it('never presses a store whose name only begins the same', () => {
    page(['Uber Eats', 'HP.com', 'Uber', 'Shellfish Market', 'Nordstrom - Special Offer']);
    const pressed: string[] = [];
    document.querySelectorAll('.offer').forEach((o) => o.querySelector('button')!.addEventListener('click', () => pressed.push(o.querySelector('p')!.textContent!)));
    expect(companionAdd([req('Uber'), req('HP'), req('Shell'), req('Nordstrom')]).map((r) => r.outcome)).toEqual(['SUCCESS', 'FAILURE', 'FAILURE', 'SUCCESS']);
    expect(pressed).toEqual(['Uber', 'Nordstrom - Special Offer']);
  });

  it('never presses the neighbour of an offer that has no button', () => {
    document.body.innerHTML = '<main><div class="offer"><p>Hilton</p><p>Spend $50, get $10 back</p></div><div class="offer"><p>Avis</p><p>Spend $90, get $20 back</p><button>Add to Card</button></div></main>';
    let presses = 0;
    document.querySelector('button')!.addEventListener('click', () => { presses += 1; });
    expect(companionAdd([req('Hilton')])[0].outcome).toBe('FAILURE');
    expect(presses).toBe(0);
    expect(companionAdd([req('Avis')])[0].outcome).toBe('SUCCESS');
  });

  it('takes terms that stand partly beside the name and partly beside the button as one offer', () => {
    document.body.innerHTML = '<div class="offer"><div><p>Hilton</p><p>Earn $10 back</p></div><div><p>when you spend $50</p><button>Add to Card</button></div></div>';
    expect(companionAdd([{ ...req('Hilton'), terms: 'Earn $10 back when you spend $50' }])[0].outcome).toBe('SUCCESS');
  });

  it('tells two offers of one store apart by their terms, also when checking', () => {
    document.body.innerHTML = ['$5 Back', '$9 Back'].map((t) => `<div class="offer"><p>Twin Shop</p> <p>${t}</p> <button>Enroll</button></div>`).join('');
    document.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => b.closest('.offer')!.remove()));
    const nine = { ...req('Twin Shop', 'nine'), terms: 'Twin Shop: $9 Back' };
    expect(companionAdd([req('Twin Shop')])[0]).toMatchObject({ outcome: 'FAILURE' }); // nothing tells them apart
    const r = companionAdd([nine])[0];
    expect(r).toMatchObject({ outcome: 'SUCCESS', byTerms: true });
    expect(document.body.textContent).not.toContain('$9 Back');
    expect(companionAdd([{ ...nine, byTerms: true }], true)[0].outcome).toBe('SUCCESS'); // the $5 one is still there and doesn't count
  });

  it('adds nothing when the page shows another card than the one the offers were read for', () => {
    page(['Hilton']);
    document.body.insertAdjacentHTML('afterbegin', '<p>Gold Card \u2022\u2022\u2022\u202231009</p>');
    let presses = 0;
    document.querySelector('button')!.addEventListener('click', () => { presses += 1; });
    expect(companionAdd([{ ...req('Hilton'), cardLastFour: '71005' }])[0]).toMatchObject({ outcome: 'FAILURE', message: 'Switch to card \u202671005 before adding this offer.' });
    expect(presses).toBe(0);
    expect(companionAdd([{ ...req('Hilton'), cardLastFour: '31009' }])[0].outcome).toBe('SUCCESS');
  });

  it('shows an offers page\'s layout without digits, balances or greetings', () => {
    const page = ['Welcome back, Sam', 'Venture X ending in 1234', 'Available balance', '$5,432.10', 'Search', 'Example Outfitters', 'Up to 8X miles', 'Get this deal', 'Help'].join('\n');
    const out = maskedOfferLines(page);
    expect(out).toEqual(expect.arrayContaining(['Example Outfitters', 'Up to #X miles', 'Get this deal']));
    expect(out.join(' ')).not.toMatch(/\d|Sam|1234|balance/i);
  });

  it('reads a store that is only a logo on Capital One\'s offers site, and no pictures elsewhere', () => {
    document.body.innerHTML = '<div><img alt="Example Outfitters logo"><span>Up to 8X miles</span></div><img alt=""><img alt="x">';
    expect(companionText().text).toBe('Up to 8X miles');
    const real = window.location;
    Object.defineProperty(window, 'location', { configurable: true, value: { hostname: 'capitaloneoffers.com', pathname: '/feed' } });
    try {
      expect(companionText().text).toBe('Example Outfitters\nUp to 8X miles');
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: real });
    }
  });

  it('shows the chosen card\'s offers, and says when the page names no card', () => {
    const o = (id: string, cardLastFour: string | null) => ({ id, merchant: 'm', title: 't', valueCents: 1, endsAt: null, decision: 'NEW', reason: null, score: 1, cardLastFour });
    const all = [o('a', '71005'), o('b', '2222'), o('c', null)];
    expect(forCard(all, '71005').map((x) => x.id)).toEqual(['a', 'c']);
    expect(forCard(all, null)).toHaveLength(3);
    expect(offersRead({ found: 104, enrolled: 10, cardMatched: true, cardLastFour: '71005' }, 9)).toBe('104 offers read for the card …71005, 10 already added.');
    expect(offersRead({ found: 1, cardMatched: false }, 3)).toBe("1 offer read. The page doesn't say which card it is for: choose the card above and read again.");
    expect(offersRead({ accepted: false, reason: 'Wrong page.' }, 1)).toBe('Wrong page.');
  });

  const at = (hostname: string, f: () => void) => {
    const real = window.location;
    Object.defineProperty(window, 'location', { configurable: true, value: { hostname, pathname: '/' } });
    try {
      f();
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: real });
    }
  };

  it('presses Chase\'s + icon once, alone or inside a button, and knows its check mark', () => {
    document.body.innerHTML = `
      <div class="t" role="button"><span>Potbelly</span><span>7% cash back</span><mds-icon type="ico_add_circle"></mds-icon></div>
      <div class="t"><span>Moen</span><span>10% cash back</span><button aria-label="Add offer"><mds-icon type="ico_add_circle"></mds-icon></button></div>
      <div class="t"><span>eBay</span><span>5% cash back</span><mds-icon type="ico_checkmark_filled"></mds-icon></div>`;
    const pressed: string[] = [];
    document.querySelectorAll('.t').forEach((t) => t.addEventListener('click', () => pressed.push(t.firstElementChild!.textContent!)));
    expect(companionAdd([req('Potbelly'), req('Moen'), req('eBay')]).map((r) => r.outcome)).toEqual(['SUCCESS', 'SUCCESS', 'ALREADY_ADDED']);
    expect(pressed).toEqual(['Potbelly', 'Moen']);
  });

  it('Capital One: presses Activate, never a button that opens the store', () => {
    document.body.innerHTML = `
      <div class="t"><img alt="Example Outfitters logo"><span>Up to 8X miles</span><button>Get this deal</button></div>
      <div class="t"><img alt="Example Grill logo"><span>10% back</span><button>Activate Offer</button></div>`;
    const pressed: string[] = [];
    document.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => pressed.push(b.textContent!)));
    at('capitaloneoffers.com', () => {
      const r = companionAdd([req('Example Outfitters'), req('Example Grill'), req('Nowhere')]);
      expect(r.map((x) => [x.outcome, !!x.opensStore])).toEqual([['FAILURE', true], ['SUCCESS', false], ['FAILURE', false]]);
    });
    expect(pressed).toEqual(['Activate Offer']);
  });

  describe('showing offers one by one', () => {
    const ask = (merchantText: string, terms: string | null = null, cardLastFour: string | null = null) => ({ externalId: 'x', cardKey: 'c', merchantText, terms, cardLastFour });
    const framed = () => [...document.querySelectorAll('[data-pointwise-offer]')].map((e) => e.id);

    it('frames the right offer and never clicks', () => {
      document.body.innerHTML = `<main><div id="a"><p>Twin Shop</p><p>5% cash back</p><button>+</button></div><div id="b"><p>Twin Shop</p><p>15% cash back</p><button>+</button></div><div id="c"><p>Twin Shop Kids</p><p>5% cash back</p><button>+</button></div></main>`;
      let clicks = 0;
      document.addEventListener('click', () => { clicks += 1; });
      expect(pageGuideScript(ask('Twin Shop', '5% cash back'), 'show')).toEqual({ found: true, added: false, touched: false, otherCard: false });
      expect(framed()).toEqual(['a']);
      pageGuideScript(ask('Twin Shop', '15% cash back'), 'show');
      expect(framed()).toEqual(['b']);
      expect(clicks).toBe(0);
      document.querySelector<HTMLElement>('#b button')!.click(); // the member
      expect(pageGuideScript(ask('Twin Shop', '15% cash back'), 'look')).toMatchObject({ found: true, added: false, touched: true });
      document.querySelector('#b button')!.outerHTML = '<span>Added</span>';
      expect(pageGuideScript(ask('Twin Shop', '15% cash back'), 'look')).toMatchObject({ added: true });
      pageGuideScript(null, 'clear');
      expect(framed()).toEqual([]);
      expect(document.querySelector<HTMLElement>('#b')!.style.outline).toBe('');
    });

    it('takes only a clear sign as added', () => {
      const says = (badge: string) => {
        document.body.innerHTML = `<main><div id="a"><p>Moen</p><p>10% cash back</p>${badge}</div></main>`;
        return pageGuideScript(ask('Moen', '10% cash back'), 'look').added;
      };
      expect(['<span>Added</span>', '<button aria-label="Added to your card"></button>', '<mds-icon type="ico_checkmark_filled"></mds-icon>', '<b>✓ Activated</b>'].map(says)).toEqual([true, true, true, true]);
      expect(['<span>Recently added</span>', '<button>Add</button>', '<span>Not added</span>', '<p>Offer must be activated before you shop</p>', '<mds-icon type="ico_add_circle"></mds-icon>'].map(says)).toEqual([false, false, false, false, false]);
    });

    it('finds a store that is only a logo, and one inside a shadow root', () => {
      document.body.innerHTML = '<main><a id="l"><img alt="Example Outfitters logo"><div>Up to 8X miles</div></a><a><img alt="Other logo"><div>Up to 8X miles</div></a><div id="h"></div></main>';
      expect(pageGuideScript(ask('Example Outfitters', 'Up to 8X miles'), 'show').found).toBe(true);
      expect(framed()).toEqual(['l']);
      document.querySelector('#h')!.attachShadow({ mode: 'open' }).innerHTML = '<div><h3>Uber</h3><p>$10 Back</p><button>Enroll</button></div>';
      expect(pageGuideScript(ask('Uber', '$10 Back'), 'look').found).toBe(true);
    });

    it('says when the page is open for another card or has no such offer', () => {
      document.body.innerHTML = '<p>Sapphire (...4321)</p><main><div><p>Moen</p><p>10% cash back</p></div></main>';
      expect(pageGuideScript(ask('Moen', '10% cash back', '9999'), 'show')).toMatchObject({ found: false, otherCard: true });
      expect(pageGuideScript(ask('Moen', '10% cash back', '4321'), 'show').found).toBe(true);
      expect(pageGuideScript(ask('Moe', '10% cash back'), 'show').found).toBe(false);
      expect(joinViews([null, { found: false, added: false, touched: true, otherCard: false }])).toMatchObject({ found: false, touched: true });
    });
  });

  it('lists the banks the member has cards at, those with offers first', () => {
    const b = offerBanks(['CHASE', 'AMEX', 'AMEX', 'NOBANK'], ISSUERS, [{ code: 'CHASE', waiting: 3, lastReadAt: '2026-12-29T00:00:00Z' }]);
    expect(b.map((x) => [x.code, x.waiting])).toEqual([['CHASE', 3], ['AMEX', 0]]);
    expect(b.every((x) => x.url.startsWith('https://'))).toBe(true);
    expect(pressNote('CHASE', 'Chase')).toMatch(/could restrict or close/);
  });

  it('says how many were added and why the others were not', () => {
    expect(addSummary([{ outcome: 'SUCCESS' }])).toBe('1 of 1 offer added.');
    expect(addSummary([{ outcome: 'SUCCESS' }, { outcome: 'ALREADY_ADDED' }, { outcome: 'FAILURE', message: 'Gone.' }, { outcome: 'FAILURE', message: 'Gone.' }])).toBe('2 of 4 offers added. 2 not added: Gone.');
  });

  it('folds away only what PointWise set aside', () => {
    const o = (decision: string) => ({ id: decision, merchant: 'm', title: 't', valueCents: 1, endsAt: null, decision, reason: null, score: 1, cardLastFour: null });
    const g = groupOffers([o('APPROVED'), o('PENDING_REVIEW'), o('IGNORED'), o('FAILED')]);
    expect([g.main.length, g.rest.map((x) => x.id)]).toEqual([3, ['IGNORED']]);
  });

  it('the inbox says what is left to do after approving', () => {
    expect(approveSummary([{ result: 'QUEUED', message: 'Waiting for your browser.' }, { result: 'QUEUED', message: 'Waiting for your browser.' }])).toBe("2 offers approved, not on your card yet. Open the bank's offers page and add them with PointWise Companion.");
    expect(approveSummary([{ result: 'SUCCESS' }, { result: 'FAILURE', message: 'The offer is expired.' }])).toBe('1 offer added. 1 offer not added: The offer is expired.');
  });
});
