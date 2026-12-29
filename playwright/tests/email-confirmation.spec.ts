import { expect, test, type APIRequestContext } from '@playwright/test';
import { ADMIN, apiRegister, uiLogin, uniqueEmail } from './helpers';

/** Security phase 2 (M-2): the confirmation email reaches Mailpit, its link confirms the address, and the administrator's override. */
const MAILPIT = process.env.MAILPIT_URL ?? 'http://mailpit:8025';

/** The confirmation link from the newest message to `to`. */
async function confirmationLink(request: APIRequestContext, to: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await res.json()) as { messages: Array<{ ID: string }> };
    if (messages.length) {
      const mail = (await (await request.get(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { Text: string; HTML: string };
      const m = /\/verify-email\?token=[\w-]+/.exec(`${mail.Text}\n${mail.HTML}`);
      if (m) return m[0];
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no confirmation email for ${to}`);
}

test.describe('Email confirmation', () => {
  test('PW-EMAIL-01 sign-up sends a link; Settings shows the status; the link confirms the address', async ({ page, request }) => {
    const { email } = await apiRegister(request);
    await uiLogin(page, email);
    await page.goto('/settings');
    const status = page.getByTestId('email-status');
    await expect(status).toContainText('Not confirmed');
    // a second email within a minute is refused with a reason
    await status.getByRole('button', { name: 'Send confirmation email' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'just sent' })).toBeVisible();

    const link = await confirmationLink(request, email);
    await page.goto(link);
    await page.getByTestId('confirm-email').click();
    await expect(page.getByTestId('email-confirmed')).toContainText(`${email} is confirmed`);
    // the link is single use
    await page.goto(link);
    await page.getByTestId('confirm-email').click();
    await expect(page.getByRole('alert').filter({ hasText: 'not valid or has expired' })).toBeVisible();

    await page.goto('/settings');
    await expect(page.getByTestId('email-status')).toContainText('Confirmed');
    await expect(page.getByTestId('email-status').getByRole('button')).toHaveCount(0);
  });

  test('PW-EMAIL-02 the administrator can mark an address confirmed', async ({ page, request }) => {
    const { email } = await apiRegister(request, uniqueEmail('confirm-by-admin'));
    await uiLogin(page, ADMIN.email, ADMIN.password);
    await page.goto('/admin');
    await page.getByLabel('Search users').fill(email);
    const row = page.getByTestId('admin-users').getByRole('row').filter({ hasText: email });
    await row.getByRole('button', { name: `Mark ${email} confirmed` }).click();
    await expect(row.getByText('Confirmed')).toBeVisible();
  });

  test('PW-EMAIL-03 sign-up is open on this test server, and the sign-in page offers it', async ({ page, request }) => {
    expect((await (await request.get('/api/v1/auth/options')).json()).signupOpen).toBe(true);
    await page.goto('/login');
    await expect(page.getByRole('link', { name: 'Create an account' })).toBeVisible();
  });
});
