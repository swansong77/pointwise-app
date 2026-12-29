'use client';

import { ToolCards } from '@/components/tool-cards';
import Link from 'next/link';
import { Badge } from '@/components/ui';
import { SectionHub } from '@/components/section-hub';
import { money, shortDate } from '@/lib/format';
import { useDashboard } from '@/lib/queries';

const TOOLS = [
  ['/wallet', 'cards', 'Wallet', 'The cards you hold, what each earns, and your own fee and nickname.'],
  ['/portfolio', 'analytics', 'Portfolio', 'What every card costs and returns in a year.'],
  ['/benefits', 'gift', 'Benefits', 'Credits and perks: what is left, and until when.'],
  ['/offers', 'offer', 'Offers', 'Card-linked offers you added, and ones you can still add.'],
  ['/cards/annual-fees', 'deadline', 'Annual Fees', 'Keep, call, downgrade or cancel, before each renewal.'],
  ['/next-card', 'target', 'Applications', 'Which card is worth opening next, and for whom.'],
  ['/five24', 'history', '5/24', 'Cards opened in 24 months, per person, and when each stops counting.'],
  ['/spending', 'bag', 'Spending', 'Purchases on every card, and the credits they earned.'],
] as const;

/** Cards & Benefits overview: the wallet, offers, fees and application status at a glance. */
export default function CardsHubPage() {
  const { data, isLoading } = useDashboard();
  return (
    <SectionHub
      section="cards"
      noLinks
      title="Cards & Benefits"
      subtitle="Your cards, their benefits and offers, annual fees and application rules."
      loading={isLoading}
      stats={
        data && [
          { label: 'Active cards', value: String(data.stats.cards), href: '/wallet' },
          { label: 'Active offers', value: String(data.stats.activeOffers), href: '/offers' },
          { label: 'Offer value available', value: money(data.stats.availableOfferValueCents), href: '/offers/inventory' },
          { label: 'Saved with offers', value: money(data.stats.redeemedValueCents), href: '/offers/savings' },
        ]
      }
      alerts={
        data && (data.expiringOffers.length > 0 || data.bonuses.some((b) => b.atRisk)) ? (
          <ul className="space-y-1 text-sm">
            {data.expiringOffers.length > 0 && (
              <li>
                <Link href="/offers/expirations" className="text-brand-700 hover:underline">
                  {data.expiringOffers.length} offer{data.expiringOffers.length === 1 ? '' : 's'} expiring soon
                </Link>
              </li>
            )}
            {data.bonuses.filter((b) => b.atRisk).map((b) => (
              <li key={b.walletCardId}>
                <Badge tone="amber">At risk</Badge> {b.name} welcome bonus — {money(b.requiredSpendCents - b.spentCents)} to go by {shortDate(b.deadline)}
              </li>
            ))}
          </ul>
        ) : undefined
      }
      recommended={
        data && data.renewals.length > 0 ? (
          <ul className="divide-y divide-slate-100 text-sm">
            {data.renewals.map((r) => (
              <li key={r.walletCardId} className="flex justify-between gap-2 py-2">
                <span>Review {r.name} before its annual fee</span>
                <span className="text-slate-600">{money(r.annualFeeCents)} on {shortDate(r.renewsAt)}</span>
              </li>
            ))}
          </ul>
        ) : undefined
      }
      health={
        data && [
          ...((data.fiveTwentyFourByMember?.length ?? 0) > 1
            ? data.fiveTwentyFourByMember!.map((m) => ({ label: `5/24 · ${m.name}`, ok: m.underLimit, detail: `${m.count}/24` }))
            : [{ label: '5/24', ok: data.fiveTwentyFour.underLimit, detail: `${data.fiveTwentyFour.count}/24` }]),
          { label: 'Welcome bonuses on track', ok: !data.bonuses.some((b) => b.atRisk), detail: `${data.bonuses.length} in progress` },
        ]
      }
    >
      <ToolCards tools={TOOLS} label="Card pages" />
    </SectionHub>
  );
}
