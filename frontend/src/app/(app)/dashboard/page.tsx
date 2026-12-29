'use client';

import { rateNotes } from '@/lib/rates';
import { BrandLogo } from '@/components/brand-logo';
import Link from 'next/link';
import { Badge, Button, ErrorText, Panel, PageHeader, ProgressBar, Spinner } from '@/components/ui';
import { Icon } from '@/components/icon';
import type { Dashboard } from '@/lib/types';
import { CardSwatch, WalletCardArt } from '@/components/card-bits';
import { useSession } from 'next-auth/react';
import { GettingStarted } from '@/components/getting-started';
import { useAuthedQuery, useDashboard, useNotifications, useWallet } from '@/lib/queries';
import { ChiefCenter } from '@/components/chief-center';
import { useEffect, useState } from 'react';
import { buildOfflineSheet, saveOfflineSheet } from '@/lib/offline';
import { InstallCard } from '@/components/install-card';
import { centsPerDollar, counted, daysLeftLabel, money, shortDate } from '@/lib/format';

const FIRST_CATEGORIES = 9;

/** Which card to use, by what you are buying: the everyday question, so it comes right after today's actions. */
function BestCards({ rows }: { rows: Dashboard['bestByCategory'] }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, FIRST_CATEGORIES);
  const unconfirmed = shown.some(({ best }) => best?.verified === false);
  return (
    <Panel title="Which card to use" data-testid="best-by-category">
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" id="best-cards">
        {shown.map(({ category, best }) => {
          const notes = best ? rateNotes({ ...best, verified: undefined }) : [];
          return (
            <li key={category.id} className="min-w-0" data-testid={category.parentSlug ? 'best-sub-category' : 'best-category'}>
              <Link href={`/categories/${category.slug}`} className="flex h-full items-center gap-3 rounded-xl border border-slate-200 p-3 hover:border-brand-300 hover:bg-brand-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                {best && <WalletCardArt walletCardId={best.walletCardId} cardId={best.cardId} name={best.name} color={best.color} size="sm" />}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-xs text-slate-600">
                    <Icon name={category.icon} className="h-3.5 w-3.5" />
                    <span className="truncate">{category.name}</span>
                  </span>
                  <span className="line-clamp-2 text-sm font-medium leading-snug text-slate-900">{best ? best.name : 'No card yet'}</span>
                  {notes.length > 0 && <span className="block truncate text-xs text-amber-700">{notes.join(' · ')}</span>}
                </span>
                {best && (
                  <span className="shrink-0 text-sm font-semibold text-slate-900">
                    {centsPerDollar(best.centsPerDollar)}
                    {best.verified === false && <span className="text-slate-500" title="Rate not confirmed by the issuer yet">*</span>}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {unconfirmed ? <p className="text-xs text-slate-600">* Rate not confirmed by the issuer yet.</p> : <span />}
        {rows.length > FIRST_CATEGORIES && (
          <Button variant="link" aria-expanded={all} aria-controls="best-cards" onClick={() => setAll((v) => !v)}>
            {all ? 'Show fewer' : `All ${rows.length} categories`}
          </Button>
        )}
      </div>
    </Panel>
  );
}

/** Home: what to do today, which card to use, then the numbers and deadlines. */
export default function DashboardPage() {
  const { data, isLoading, error } = useDashboard();
  const notes = useNotifications();
  const wallet = useWallet();
  const { data: session } = useSession();
  // someone may start with points instead of cards
  const loyalty = !!useAuthedQuery<unknown[]>(['loyalty', 'accounts'], '/loyalty/accounts', { enabled: data?.stats.cards === 0 }).data?.length;
  // keep the "Which card to use" sheet on this device for times without a connection (cleared on sign-out)
  useEffect(() => {
    if (data?.bestByCategory && wallet.data) void saveOfflineSheet(buildOfflineSheet(data.bestByCategory, wallet.data));
  }, [data, wallet.data]);
  if (isLoading) return <Spinner label="Loading dashboard" />;
  if (error) return <ErrorText error={error} />;
  if (!data) return null;

  const daysUntil = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);

  return (
    <div className="space-y-6">
      <PageHeader title="Today" />
      <InstallCard />
      {data.stats.cards === 0 && <GettingStarted name={session?.user?.name} />}
      {(data.stats.cards > 0 || loyalty) && <ChiefCenter brief />}


      {data.stats.cards > 0 && (
        <>
      <BestCards rows={data.bestByCategory} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" data-testid="stats">
        {[
          ['Active cards', String(data.stats.cards)],
          ['Active offers', String(data.stats.activeOffers)],
          ['Offer value available', money(data.stats.availableOfferValueCents)],
          ['Saved with offers', money(data.stats.redeemedValueCents)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
        <Panel title="Expiring soon" action={<Link href="/offers" className="text-sm text-brand-700 hover:underline">All offers</Link>} data-testid="expiring-offers">
          {data.expiringOffers.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing expiring in the next few days.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.expiringOffers.map((uo) => (
                <li key={uo.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {uo.offer.merchant ? <BrandLogo brand={{ name: uo.offer.merchant.name }} size="md" decorative /> : <CardSwatch color={uo.walletCard.card.color} size="sm" />}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{uo.offer.title}</p>
                      <p className="text-xs text-slate-500">{uo.walletCard.nickname || uo.walletCard.card.name}</p>
                    </div>
                  </div>
                  <Badge tone="amber">{uo.offer.endsAt ? daysLeftLabel(daysUntil(uo.offer.endsAt)) : 'No expiry'}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Upcoming annual fees" data-testid="renewals">
          {data.renewals.length === 0 ? (
            <p className="text-sm text-slate-500">No annual fees in the next 60 days.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.renewals.map((r) => (
                <li key={r.walletCardId} className="flex justify-between py-2 text-sm">
                  <span className="flex items-center gap-2"><WalletCardArt walletCardId={r.walletCardId} name={r.name} size="sm" />{r.name}</span>
                  <span className="text-slate-600">
                    {money(r.annualFeeCents)} on {shortDate(r.renewsAt)} ({r.daysUntil}d)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Notifications" action={<Link href="/notifications" className="text-sm text-brand-700 hover:underline">All</Link>} data-testid="home-notifications">
          {!notes.data || notes.data.length === 0 ? (
            <p className="text-sm text-slate-500">You are all caught up.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {notes.data.slice(0, 4).map((n) => (
                <li key={n.id} className="py-2 text-sm">
                  {n.link ? <Link href={n.link} className={n.readAt ? 'text-slate-700 hover:underline' : 'font-medium text-slate-900 hover:underline'}>{n.title}</Link> : <span>{n.title}</span>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        </div>
        <div className="space-y-6">
        <Panel title="Welcome bonuses" data-testid="bonuses">
          {data.bonuses.length === 0 ? (
            <p className="text-sm text-slate-500">No welcome bonuses in progress.</p>
          ) : (
            <ul className="space-y-4">
              {data.bonuses.map((b) => (
                <li key={b.walletCardId}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{b.name}</span>
                    <span className="text-slate-500">
                      {money(b.spentCents)} / {money(b.requiredSpendCents)}
                    </span>
                  </div>
                  <ProgressBar value={b.percent} tone={b.atRisk ? 'amber' : 'brand'} label={`${b.name} bonus progress`} />
                  <p className="mt-1 text-xs text-slate-500">
                    {counted(b.daysLeft, 'day')} left · deadline {shortDate(b.deadline)} {b.atRisk && <Badge tone="amber">At risk</Badge>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="5/24 status" data-testid="five-twenty-four">
          <p className="text-3xl font-semibold">
            {data.fiveTwentyFour.count}
            <span className="text-base font-normal text-slate-500">/24</span>
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Personal cards opened in the last 24 months.{' '}
            {data.fiveTwentyFour.underLimit ? <Badge tone="green">Under 5/24</Badge> : <Badge tone="red">At or over 5/24</Badge>}
          </p>
          {data.fiveTwentyFour.nextDropAt && <p className="mt-2 text-xs text-slate-500">Next drop: {shortDate(data.fiveTwentyFour.nextDropAt)}</p>}
          {(data.fiveTwentyFourByMember?.length ?? 0) > 1 && (
            <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm" aria-label="5/24 for the rest of the household" data-testid="five24-members">
              {data.fiveTwentyFourByMember!.slice(1).map((m) => (
                <li key={m.profileId} className="flex justify-between gap-2">
                  <span>{m.name}</span>
                  <Badge tone={m.underLimit ? 'green' : 'red'}>{m.count}/24</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
