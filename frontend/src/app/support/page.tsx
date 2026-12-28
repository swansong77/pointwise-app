import Link from 'next/link';
import { Section, TextPage } from '@/components/public-page';
import { siteInfo } from '@/lib/site';

export const metadata = { title: 'Support' };
export const dynamic = 'force-dynamic';

export default function SupportPage() {
  const { operator, supportEmail, sourceUrl } = siteInfo();
  return (
    <TextPage title="Support" intro="Where to get help depends on what went wrong.">
      <Section title="Your account, sign-in or data">
        {supportEmail ? (
          <p>
            Write to {operator ?? 'the administrator of this server'} at <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.
          </p>
        ) : (
          <p>Ask {operator ?? 'the person who runs this server'}. They create accounts, reset lost sign-ins and look after the backups.</p>
        )}
        <p>
          Forgot your password? <Link href="/forgot-password">Reset it by email</Link>.
        </p>
      </Section>
      <Section title="A statement or balance was read wrong">
        <p>Correct it by hand first. Then report the layout, using made-up numbers.</p>
        <p>Never post a real statement, balance, card number or screenshot of your account in a public report.</p>
      </Section>
      <Section title="A bug or an idea">
        <p>
          Open an issue on <a href={`${sourceUrl}/issues`}>the project’s page</a>. Say what you did, what you expected and what happened.
        </p>
      </Section>
      <Section title="A security problem">
        <p>
          Please don’t open a public issue. Report it privately, as described in <a href={`${sourceUrl}/blob/HEAD/SECURITY.md`}>the security policy</a>.
        </p>
      </Section>
      <Section title="A lost or stolen card">
        <p>Call your card issuer. PointWise can’t block a card or act on your bank account.</p>
      </Section>
    </TextPage>
  );
}
