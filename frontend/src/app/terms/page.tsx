import Link from 'next/link';
import { Section, TextPage } from '@/components/public-page';
import { siteInfo } from '@/lib/site';

export const metadata = { title: 'Terms' };
export const dynamic = 'force-dynamic';

export default function TermsPage() {
  const { operator } = siteInfo();
  return (
    <TextPage title="Terms of use" intro={<>These terms cover your use of this PointWise server{operator ? <>, run by {operator}</> : null}. The software itself has its own open-source license.</>}>
      <Section title="Information, not financial advice">
        <p>PointWise compares cards, offers and points using published terms and the data you give it. It can be wrong or out of date. Check the issuer’s or program’s own terms before you apply for a card, move points or rely on a credit.</p>
        <p>Approval odds, point values and 5/24 counts are estimates. Issuers make their own decisions.</p>
      </Section>
      <Section title="Your account">
        <ul>
          <li>Give accurate details and keep your sign-in to yourself.</li>
          <li>Add another person’s cards or accounts only with their permission.</li>
          <li>Don’t try to break into the server, overload it or reach other people’s data.</li>
        </ul>
      </Section>
      <Section title="Banks and loyalty programs">
        <p>Some banks and programs restrict automated access to accounts. The browser extension and PointWise Sync act only on what you turn on. You are responsible for following the terms of the accounts you connect.</p>
        <p>PointWise is independent. It is not affiliated with, or endorsed by, any bank, card network, airline, hotel or store it mentions. Their names and logos belong to them.</p>
      </Section>
      <Section title="Paid plans">
        <p>
          Where this server charges for Pro, you see the price before you pay and the payment company handles your card. You can cancel in Settings and keep Pro until the period you paid for ends. See <Link href="/pricing">plans</Link>.
        </p>
      </Section>
      <Section title="Open-source software, no warranty">
        <p>
          PointWise is licensed under the GNU Affero General Public License, version 3. You may use, study, share and change it under that license, and <a href="/source">get its source code</a>. It comes without warranty, as far as the law
          allows.
        </p>
      </Section>
      <p className="text-sm text-slate-600">This is a draft that the operator should review with a lawyer before offering PointWise to the public.</p>
    </TextPage>
  );
}
