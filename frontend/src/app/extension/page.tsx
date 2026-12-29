import { ExtensionInstall } from '@/components/extension-install';
import { PublicPage } from '@/components/public-page';

export const metadata = { title: 'Set up the browser extension', robots: { index: false }, referrer: 'no-referrer' as const };
export const dynamic = 'force-dynamic';

/** Open to anyone with a setup link (/extension#code): the person installing it may have no sign-in of their own. */
export default function ExtensionPage() {
  return (
    <PublicPage signIn={false}>
      <ExtensionInstall />
    </PublicPage>
  );
}
