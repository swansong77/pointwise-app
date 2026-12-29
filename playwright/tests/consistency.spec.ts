import { expect, test } from '@playwright/test';
import { apiAddCard, apiRegister, uiLogin } from './helpers';

const API = process.env.API_URL ?? 'http://backend:4000';

/** The same fact reads the same on every page (the sample household: Jordan, Riley and Sam). */
test.describe('Pages agree with each other', () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page, 'family@pointwise.local', 'Family12345!');
  });

  test('PW-CON-01 5/24 is counted per person, on Home, on Cards and on its own page', async ({ page }) => {
    await page.goto('/five24');
    const own = page.getByText(/^\d+\/24$/).first();
    await expect(own).toBeVisible();
    const jordan = (await own.textContent())!.trim();
    await page.goto('/dashboard');
    await expect(page.getByTestId('five-twenty-four')).toContainText(jordan);
    await expect(page.getByTestId('five24-members').locator('li')).toHaveCount(2);
    await page.goto('/cards');
    const health = page.getByTestId('hub-health').locator('li');
    await expect(health.filter({ hasText: '5/24 · Jordan' })).toContainText(jordan);
    await expect(health.filter({ hasText: '5/24 ·' })).toHaveCount(3);
  });

  test('PW-CON-02 no page writes a date as 2026-12-31, and each tab is named', async ({ page }) => {
    for (const [path, title] of [
      ['/dashboard', /Dashboard · PointWise/],
      ['/chief-of-staff', /Chief of Staff · PointWise/],
      ['/benefits/reconciliation', /Reconcil\w* · PointWise/i],
      ['/copilot', /Copilot · PointWise/],
    ] as const) {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveTitle(title);
      expect(await page.locator('main').innerText(), path).not.toMatch(/\b20\d\d-\d\d-\d\d\b/);
    }
  });

  test('PW-CON-03 the Action Center opens on a list with something in it, and phones never scroll sideways', async ({ page }) => {
    await page.goto('/action-center');
    await expect(page.getByTestId('center-list').locator('li').first()).toBeVisible();
    await page.setViewportSize({ width: 375, height: 800 });
    for (const path of ['/dashboard', '/household', '/chief-of-staff', '/brands', '/benefits', '/loyalty', '/certificates/free-nights']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
    }
    // a desktop window at 400 % zoom (WCAG 1.4.10)
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of ['/five24', '/spending', '/import', '/loyalty?tab=transfers', '/loyalty?tab=sync']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
    }
  });

  test('PW-CON-04 a wrong address gets a page with a way back', async ({ page }) => {
    const res = await page.goto('/no-such-page');
    expect(res!.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await page.getByRole('link', { name: 'Go to your home page' }).click();
    await expect(page).toHaveURL(/dashboard/);
  });
});

test('PW-CON-05 the yearly fee: an authorized-user card does not repeat the main card’s, and your own amount wins', async ({ page, request }) => {
  const u = await apiRegister(request);
  const card = await apiAddCard(request, u.token, 'contoso-gold');
  await uiLogin(page, u.email);
  const fee = async () => (await (await request.get(`${API}/api/v1/portfolio`, { headers: { Authorization: `Bearer ${u.token}` } })).json()).totals.annualFeeCents;
  expect(await fee()).toBe(25_000);
  await request.patch(`${API}/api/v1/wallet/cards/${card.id}`, { headers: { Authorization: `Bearer ${u.token}` }, data: { cardholder: 'AUTHORIZED_USER' } });
  expect(await fee()).toBe(0);
  const row = page.getByTestId('wallet-card');
  for (const [typed, cents] of [['19.50', 1_950], ['', 0]] as const) {
    await page.goto('/wallet');
    await row.getByRole('button', { name: 'Edit' }).click();
    await expect(row.getByText('Leave empty to use $0.')).toBeVisible();
    await row.getByLabel('Annual fee you pay ($)').fill(typed);
    await row.getByRole('button', { name: 'Save' }).click();
    await expect(row.getByRole('button', { name: 'Edit' })).toBeVisible();
    expect(await fee()).toBe(cents);
  }
});

test('PW-UX-01 Home shows the three most urgent things and which card to use; an offer that fits several cards is listed once', async ({ page }) => {
  await uiLogin(page, 'family@pointwise.local', 'Family12345!');
  await expect(page.getByTestId('chief-greeting')).toBeVisible();
  await expect(page.getByTestId('chief-top-list').getByTestId('exec-item')).toHaveCount(3);
  const cards = page.getByTestId('best-by-category');
  await expect(cards.getByRole('listitem')).toHaveCount(9);
  await cards.getByRole('button', { name: /^All \d+ categories$/ }).click();
  expect(await cards.getByRole('listitem').count()).toBeGreaterThan(9);

  await page.goto('/offers');
  const add = page.getByTestId('eligible-offers');
  await expect(add).toBeVisible();
  const names = await add.getByRole('button', { name: /^Add offer / }).evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')));
  expect(new Set(names).size).toBe(names.length);
  await expect(add.getByLabel(/^Card for /).first()).toBeVisible();
});

test('PW-UX-02 the account menu opens, closes with Escape and leads to Settings', async ({ page }) => {
  await uiLogin(page, 'family@pointwise.local', 'Family12345!');
  await page.getByTestId('account-button').click();
  await expect(page.getByTestId('account-menu')).toContainText('family@pointwise.local');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('account-menu')).toHaveCount(0);
  await page.getByTestId('account-button').click();
  await page.getByTestId('account-menu').getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings$/);
});
