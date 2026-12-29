import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { uiLogin } from './helpers';

/** Light, dark or match the device (src/lib/theme.ts): the choice sticks, the first paint is right, and dark stays readable. */
const theme = (page: Page) => page.evaluate(() => ({ choice: document.documentElement.dataset.theme, panel: getComputedStyle(document.body).backgroundColor }));
const LIGHT = 'rgb(248, 250, 252)';
const DARK = 'rgb(13, 21, 36)';

test('PW-THEME-01 dark from the account menu applies at once, survives a reload without a flash, and light brings it back', async ({ page }) => {
  await uiLogin(page, 'family@pointwise.local', 'Family12345!');
  expect(await theme(page)).toEqual({ choice: 'light', panel: LIGHT });
  await page.getByTestId('account-button').click();
  await page.getByTestId('account-menu').getByRole('button', { name: 'Dark' }).click();
  expect(await theme(page)).toEqual({ choice: 'dark', panel: DARK });
  // the server itself sends the page as dark: nothing light is painted first
  const html = await (await page.request.get('/dashboard')).text();
  expect(html).toContain('data-theme="dark"');
  await page.goto('/settings#appearance');
  const panel = page.getByTestId('appearance');
  await expect(panel.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('button', { name: 'Light' }).click();
  expect(await theme(page)).toEqual({ choice: 'light', panel: LIGHT });
});

test('PW-THEME-02 Match device follows the device while the page is open', async ({ page }) => {
  await uiLogin(page, 'family@pointwise.local', 'Family12345!');
  await page.goto('/settings');
  await page.getByTestId('appearance').getByRole('button', { name: 'Match device' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  expect((await theme(page)).panel).toBe(DARK);
  await page.emulateMedia({ colorScheme: 'light' });
  expect((await theme(page)).panel).toBe(LIGHT);
});

test('PW-THEME-03 dark is readable, logos keep their white tile, and the keyboard focus shows', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'pw-theme', value: 'dark', url: baseURL! }]);
  await page.goto('/login');
  expect((await theme(page)).panel).toBe(DARK);
  await uiLogin(page, 'family@pointwise.local', 'Family12345!');
  for (const path of ['/dashboard', '/wallet', '/loyalty', '/certificates/expirations', '/copilot', '/settings', '/merchants']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await page.waitForLoadState('networkidle');
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${path} ${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
  }
  const logo = page.locator('main [data-testid="brand-logo"] img').first().locator('..');
  expect(await logo.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
  for (const value of ['dark', 'light']) {
    await context.addCookies([{ name: 'pw-theme', value, url: baseURL! }]);
    await page.goto('/offers');
    const button = page.getByRole('button', { name: '+ Custom offer' });
    await page.getByRole('link', { name: 'Intelligence', exact: true }).focus();
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    expect(await button.evaluate((e) => getComputedStyle(e).boxShadow), value).toMatch(/0px 0px 0px 4px/);
  }
});
