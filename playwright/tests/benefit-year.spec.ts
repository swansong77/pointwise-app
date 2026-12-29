import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { uiLogin } from './helpers';

test('PW-YEAR-01 the year of credits: a row per credit, a line at today, and it fits a phone', async ({ page }) => {
  await uiLogin(page, 'family@pointwise.local', 'Family12345!');
  await page.goto('/benefits');
  const panel = page.getByTestId('benefit-year');
  await expect(panel.getByRole('heading', { name: /^Your credits in \d{4}$/i })).toBeVisible();
  await expect(panel.getByTestId('year-today')).toBeVisible();
  const row = panel.getByTestId('year-row').filter({ hasText: 'Dining credit' }).first();
  expect(await row.locator('[data-state]').count()).toBeGreaterThan(0);
  await expect(panel.getByTestId('year-totals')).toContainText('can still be used');
  const r = await new AxeBuilder({ page }).include('[data-testid="benefit-year"]').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
