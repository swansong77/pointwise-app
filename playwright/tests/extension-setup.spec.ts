import { expect, test } from '@playwright/test';

test.describe('Setting up the browser extension', () => {
  test('PW-EXT-01 without a link the page installs or updates, and offers the file', async ({ page, request, isMobile }) => {
    await page.goto('/extension');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Install or update the browser extension');
    if (isMobile) return expect(page.getByTestId('setup-wrong-browser')).toContainText('Open this link on your computer');
    await expect(page.getByTestId('setup-step')).toHaveCount(4);
    const file = await request.get('/downloads/pointwise-companion.zip');
    expect(file.ok()).toBe(true);
    expect((await file.body()).subarray(0, 2).toString()).toBe('PK');
    expect((await (await request.get('/downloads/companion.json')).json()).version).toMatch(/^\d+\.\d+/);
  });

  test('PW-EXT-03 connecting an installed extension needs a sign-in, and /discover answers extensions only', async ({ page, request }) => {
    await page.goto('/extension/new');
    await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fextension%2Fnew/);
    expect((await request.post('/discover')).status()).toBe(404);
    expect((await request.post('/discover', { headers: { Origin: 'https://example.com' } })).status()).toBe(404);
    const r = await request.post('/discover', { headers: { Origin: 'chrome-extension://abcdefghijklmnop' } });
    expect(await r.json()).toMatchObject({ app: 'pointwise' });
    expect(r.headers()['access-control-allow-origin']).toBe('chrome-extension://abcdefghijklmnop');
  });

  test('PW-EXT-02 a link that does not exist says so', async ({ page }) => {
    await page.goto(`/extension#${'A'.repeat(32)}`);
    await expect(page.getByTestId('setup-bad-link')).toContainText('This link doesn’t work');
  });
});
