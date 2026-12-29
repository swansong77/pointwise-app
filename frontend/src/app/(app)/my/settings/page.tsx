'use client';

import { MyBrowserSetup } from '@/components/extension-setup';
import { EmailConfirmation } from '@/components/email-confirmation';
import { TwoFactorSettings } from '@/components/two-factor-settings';
import { PasskeySettings } from '@/components/passkey-settings';
import { NotificationPrefs } from '@/components/notification-prefs';
import { Loading, PageHeader, Panel } from '@/components/ui';
import type { MemberMe } from '@/lib/member';
import { AppearancePanel } from '@/components/theme-choice';
import { useAuthedQuery } from '@/lib/queries';

/** A household member's own settings: how and when they hear from PointWise. These are theirs alone. */
export default function MySettingsPage() {
  const me = useAuthedQuery<MemberMe>(['member', 'me'], '/member/me');
  if (!me.data) return <Loading q={me} label="Loading settings" />;
  return (
    <div className="space-y-6">
      <PageHeader title="My settings" subtitle="How and when you hear from PointWise. Your choices apply only to you; the household owner has their own." />
      {me.data && (
        <Panel title="My sign-in" data-testid="my-signin">
          <p className="text-sm text-slate-700">
            You sign in as <strong>{me.data.email}</strong> in {me.data.household}. To change your password, use <em>Forgot password</em> on the sign-in page.
          </p>
          <div className="mt-3">
            <EmailConfirmation email={me.data.email} confirmed={!!me.data.emailConfirmed} invalidate={[['member', 'me']]} />
          </div>
        </Panel>
      )}
      {me.data && <PasskeySettings />}
      {me.data && <TwoFactorSettings account={me.data.email} />}
      {me.data?.canEdit && <MyBrowserSetup />}
      <AppearancePanel />
      <NotificationPrefs member />
    </div>
  );
}
