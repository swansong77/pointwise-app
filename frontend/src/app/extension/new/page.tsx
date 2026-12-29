import { ConnectBrowser } from '@/components/connect-browser';
import { PublicPage } from '@/components/public-page';

export const metadata = { title: 'Connect this browser', robots: { index: false }, referrer: 'no-referrer' as const };
export const dynamic = 'force-dynamic';

/** Opened by the installed extension after its owner picked this server. Needs a sign-in (middleware.ts), of the owner or of a member. */
export default function NewExtensionPage() {
  return (
    <PublicPage signIn={false}>
      <ConnectBrowser />
    </PublicPage>
  );
}
