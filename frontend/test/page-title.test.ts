import { describe, expect, it } from 'vitest';
import { months } from '../src/lib/format';
import { pageTitle } from '../src/lib/nav';

describe('the browser tab', () => {
  it('is named after the page, its tab or its section', () => {
    expect(pageTitle('/benefits')).toBe('Benefits · PointWise');
    expect(pageTitle('/five24')).toBe('5/24 · PointWise');
    expect(pageTitle('/settings/integrations')).toBe('Connections & Sync Hub · PointWise');
    expect(pageTitle('/wallet/some-card')).toBe('Wallet · PointWise');
    expect(pageTitle('/loyalty', 'tab=sync')).not.toBe(pageTitle('/loyalty'));
    expect(pageTitle('/my')).toBe('My view · PointWise');
    expect(pageTitle('/nowhere')).toBe('PointWise');
  });
});

it('one month, several months', () => {
  expect([months(1), months(18), months(null)]).toEqual(['1 month', '18 months', '? months']);
});
