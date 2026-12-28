/** What each plan includes, for the pricing page. The API enforces it (backend/src/domain/entitlements.ts); test/public-pages.test.tsx keeps the two equal. */
export const PLANS = {
  FREE: { maxCards: 5, maxTrackedOffers: 20, offerAlerts: false, profiles: false, calculatorCompare: false },
  PRO: { maxCards: Number.MAX_SAFE_INTEGER, maxTrackedOffers: Number.MAX_SAFE_INTEGER, offerAlerts: true, profiles: true, calculatorCompare: true },
} as const;

export const PRICE_CENTS = { month: 799, year: 5999, lifetime: 14999 } as const;
export const TRIAL_DAYS = 7;
export const price = (cents: number) => `$${(cents / 100).toFixed(2)}`;
