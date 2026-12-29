'use client';

import { ToolCards } from '@/components/tool-cards';
import { SectionHub } from '@/components/section-hub';
import { money } from '@/lib/format';
import { monthLabel, type SavingsSummary } from '@/lib/offer-dashboards';
import type { SpendSummary } from '@/lib/spend';
import { useAuthedQuery } from '@/lib/queries';

const TOOLS = [
  ['/analytics/value-created', 'analytics', 'Value Created', 'What your cards, offers and points brought in, by month and person.'],
  ['/analytics/spending', 'bag', 'Spending', 'Where the money goes, and where another card would have earned more.'],
  ['/offers/savings', 'offer', 'Savings', 'What your offers returned, and what you missed.'],
] as const;

/** Analytics overview: the headline numbers that exist today; the deeper reports are on their way. */
export default function AnalyticsHubPage() {
  const sav = useAuthedQuery<SavingsSummary>(['offers', 'savings'], '/offers/intel/savings');
  const spend = useAuthedQuery<SpendSummary>(['spending', 'summary'], '/spending/summary?days=30');
  const t = sav.data?.totals;
  return (
    <SectionHub
      section="analytics"
      noLinks
      title="Analytics"
      subtitle="Value created, savings, spending and rewards performance."
      loading={sav.isLoading || spend.isLoading}
      failed={[sav, spend].find((x) => x.isError)}
      stats={[
        ...(t
          ? [
              { label: 'Saved with offers', value: money(t.actualCents), href: '/offers/savings' },
              { label: 'Credits used this year', value: money(t.creditsThisYearCents), href: '/benefits' },
              { label: 'Offers missed', value: money(t.missedCents), href: '/offers/savings', note: 'in the last 12 months' },
            ]
          : []),
        ...(spend.data ? [{ label: 'Spent (30 days)', value: money(spend.data.totalCents), href: '/spending' }] : []),
      ]}
      activity={
        sav.data && sav.data.byMonth.some((m) => m.actualCents > 0) ? (
          <ul className="divide-y divide-slate-100 text-sm">
            {sav.data.byMonth.slice(-6).map((m) => (
              <li key={m.month} className="flex justify-between py-2">
                <span>{monthLabel(m.month)}</span>
                <span>{money(m.actualCents)} saved with offers</span>
              </li>
            ))}
          </ul>
        ) : undefined
      }
    >
      <ToolCards tools={TOOLS} label="Reports" />
    </SectionHub>
  );
}
