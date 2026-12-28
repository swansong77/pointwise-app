import Link from 'next/link';
import { Section, TextPage } from '@/components/public-page';
import { siteInfo } from '@/lib/site';

export const metadata = { title: 'Privacy' };
export const dynamic = 'force-dynamic';

export default function PrivacyPage() {
  const { operator } = siteInfo();
  const who = operator ?? 'the person or organization that runs this server';
  return (
    <TextPage title="Privacy" intro={<>PointWise is software that people run on their own servers. Your data on this one is held by {who}, not by the PointWise project.</>}>
      <Section title="What is stored">
        <ul>
          <li>Your name, email address and a one-way hash of your password.</li>
          <li>Your cards by name, with the last four or five digits. Never full card numbers or security codes.</li>
          <li>What you enter or import: purchases, credits, offers, points balances, elite status, trips and household members.</li>
          <li>Loyalty numbers, and mailbox or bank connections if you add them. These are encrypted.</li>
          <li>A record of sign-ins, security changes and use of the app, kept on this server.</li>
        </ul>
        <p>Statement files, email bodies and captured pages are read for the facts in them and then discarded. Your location is used to answer a “nearby” search and is not saved.</p>
      </Section>
      <Section title="Passwords for banks and loyalty programs">
        <p>Adding cards, statements and balances never requires a bank or program password. You can choose to save the sign-in of a loyalty program, one account at a time, if the administrator has turned this on. It is off by default.</p>
        <p>A saved sign-in is encrypted and is never offered for Chase or Capital One. You can see each time it was used, and remove it at any time.</p>
        <p>LoyaltySync and BenefitSync are separate services on the same server. If you connect a program or card issuer there, they keep what you connect in their own encrypted store.</p>
      </Section>
      <Section title="What leaves the server">
        <ul>
          <li>PointWise contains no advertising or third-party tracking.</li>
          <li>Cloud AI models are off unless the administrator adds one and you agree in Settings. Even then they get a masked summary, without names, card numbers or exact amounts, and Settings lists what was sent.</li>
          <li>Emails and browser notifications go through the mail and push services the server uses.</li>
          <li>If this server offers bank connections, paid plans, or sign-in with Google or Apple, those companies handle that part under their own terms.</li>
        </ul>
      </Section>
      <Section title="Your household">
        <p>The account owner sees the cards and points of everyone in the household. A member with their own sign-in sees only their own, unless the owner also shares the overview.</p>
      </Section>
      <Section title="Export or delete your data">
        <p>
          In Settings you can download what you have in PointWise, and delete your account. Deleting it removes your data from the live PointWise database. Backups made earlier keep a copy until they are replaced. Programs you connected to
          LoyaltySync or BenefitSync should be disconnected there first.
        </p>
        <p>
          For anything else, <Link href="/support">contact whoever runs this server</Link>.
        </p>
      </Section>
      <p className="text-sm text-slate-600">This page describes how the software works. It is a draft that the operator should review with a lawyer before offering PointWise to the public.</p>
    </TextPage>
  );
}
