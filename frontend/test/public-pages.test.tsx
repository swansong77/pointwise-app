import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import PricingPage from '@/app/pricing/page';
import PrivacyPage from '@/app/privacy/page';
import SupportPage from '@/app/support/page';
import TermsPage from '@/app/terms/page';
import { GET as source } from '@/app/source/route';
import { SiteFooter } from '@/components/site-footer';
import { PLANS, PRICE_CENTS, TRIAL_DAYS } from '@/lib/plans';
import { DEFAULT_SOURCE_URL, siteInfo } from '@/lib/site';
import { isProtected } from '@/middleware';
import { PLAN_LIMITS, PRICES } from '../../backend/src/domain/entitlements';

const KEYS = ['OPERATOR_NAME', 'SUPPORT_EMAIL', 'SOURCE_URL'];
afterEach(() => KEYS.forEach((k) => delete process.env[k]));

describe('public pages', () => {
  it('the plans page promises exactly what the API enforces, at the API’s prices', () => {
    expect(PLANS).toEqual(PLAN_LIMITS);
    expect(PRICE_CENTS).toEqual({ month: PRICES.month.cents, year: PRICES.year.cents, lifetime: PRICES.lifetime.cents });
    expect(TRIAL_DAYS).toBe(PRICES.year.trialDays);
    render(<PricingPage />);
    expect(screen.getByRole('row', { name: /Cards in your wallet Up to 5 Unlimited/ })).toBeInTheDocument();
    expect(screen.getByText(/\$7\.99 a month, \$59\.99 a year with a 7-day free trial, or \$149\.99 once/)).toBeInTheDocument();
    expect(screen.getByText(/planned. It isn’t available yet/)).toBeInTheDocument();
  });

  it('every footer link leads to a page that needs no sign-in', () => {
    render(<SiteFooter />);
    const links = within(screen.getByTestId('site-footer')).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/pricing', '/privacy', '/terms', '/support', '/source']);
    for (const l of links) expect(isProtected(l.getAttribute('href')!)).toBe(false);
  });

  it('names the operator and the support address when the server sets them', () => {
    process.env.OPERATOR_NAME = 'Example Household';
    process.env.SUPPORT_EMAIL = 'help@example.com';
    render(<SupportPage />);
    expect(screen.getByRole('link', { name: 'help@example.com' })).toHaveAttribute('href', 'mailto:help@example.com');
    render(<PrivacyPage />);
    expect(screen.getByText(/held by Example Household/)).toBeInTheDocument();
    render(<TermsPage />);
    expect(screen.getByText(/run by Example Household/)).toBeInTheDocument();
  });

  it('works without any of the settings', () => {
    render(<SupportPage />);
    expect(screen.getByText(/Ask the person who runs this server/)).toBeInTheDocument();
    render(<PrivacyPage />);
    expect(screen.getByText(/off by default/)).toBeInTheDocument();
  });

  it('accepts only a plain https source address and a plain email address', () => {
    expect(siteInfo({}).sourceUrl).toBe(DEFAULT_SOURCE_URL);
    expect(siteInfo({ SOURCE_URL: 'https://git.example.com/pointwise/' }).sourceUrl).toBe('https://git.example.com/pointwise');
    for (const bad of ['javascript:alert(1)', 'http://git.example.com', 'https://user:secret@git.example.com', 'nonsense']) expect(siteInfo({ SOURCE_URL: bad }).sourceUrl).toBe(DEFAULT_SOURCE_URL);
    for (const bad of ['help', 'a b@example.com', '"><script>@x.y']) expect(siteInfo({ SUPPORT_EMAIL: bad }).supportEmail).toBeNull();
  });

  it('sends "Source code" to the address of the version this server runs', () => {
    process.env.SOURCE_URL = 'https://git.example.com/pointwise';
    const res = source();
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('https://git.example.com/pointwise');
  });
});
