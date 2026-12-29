'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ExecItemCard } from '@/components/exec-item';
import { Badge, Loading, Panel } from '@/components/ui';
import { CenterKey, CenterList, ChiefOverview } from '@/lib/chief';
import { counted, money } from '@/lib/format';
import { useAuthedQuery } from '@/lib/queries';

function Tile({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3" data-testid={testId}>
      <p className="text-xs text-slate-600">{label}</p>
      <p className="mt-1 text-xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

/** The Action Center: every recommended action, grouped by when it should be done. */
export function ActionCenterPanel({ center }: { center: ChiefOverview['center'] }) {
  const actions = useAuthedQuery<CenterList[]>(['chief', 'actions'], '/chief/actions');
  // the soonest list with something in it, until the person picks one
  const [picked, setTab] = useState<CenterKey | null>(null);
  const tab: CenterKey = picked ?? center.find((h) => h.count > 0)?.key ?? 'TODAY';
  const list = actions.data?.find((h) => h.key === tab);
  return (
    <Panel title="Action Center" data-testid="chief-actions">
        <div role="group" aria-label="When" className="flex flex-wrap gap-2">
          {center.map((h) => (
            <button
              key={h.key}
              type="button"
              aria-pressed={h.key === tab}
              onClick={() => setTab(h.key)}
              data-testid={`center-tab-${h.key.toLowerCase()}`}
              className={`rounded-full px-3 py-1 text-sm font-medium ring-1 focus-visible:ring-2 focus-visible:ring-brand-500 ${h.key === tab ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'}`}
            >
              {h.label} <span className="ml-1 text-xs opacity-80">{h.count}</span>
            </button>
          ))}
        </div>
        <div className="mt-3" data-testid="center-list">
          {!actions.data ? (
            <Loading q={actions} />
          ) : list && list.items.length > 0 ? (
            <ul className="space-y-2">
              {list.items.map((i) => (
                <ExecItemCard key={i.id} i={i} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600" data-testid="center-empty">
              Nothing here.
            </p>
          )}
        </div>
    </Panel>
  );
}

/** how many actions Home shows; the rest are one tap away */
const HOME_ACTIONS = 3;

/**
 * Top ten actions, the Action Center by horizon, and what has been lost or can still be saved.
 * `brief` is the home page's version: the greeting, the numbers and the top three, with a link to the full Action Center.
 */
export function ChiefCenter({ brief = false }: { brief?: boolean }) {
  const o = useAuthedQuery<ChiefOverview>(['chief', 'overview'], '/chief/overview');
  if (!o.data) return <Loading q={o} label="Preparing your briefing" />;
  const d = o.data;
  const s = d.summary;
  return (
    <div className="space-y-6" data-testid="chief-center">
      <section aria-label="Today at a glance" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900" data-testid="chief-greeting">
          {d.greeting} {s.highPriority ? `You have ${s.highPriority} high-priority action${s.highPriority === 1 ? '' : 's'}.` : 'Nothing urgent today.'}
        </h2>
        {(!brief || s.totalActions === 0) && <p className="mt-1 text-xs text-slate-600">
          {s.totalActions > 0
            ? `${counted(s.totalActions, 'item')} ranked from everything PointWise knows about your cards, offers, points and certificates. Confidence ${d.confidence}%.`
            : 'Add your cards, offers and loyalty accounts, and PointWise ranks what to do first.'}
        </p>}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
          <Tile label="Value at risk" value={money(s.valueAtRiskCents)} testId="tile-risk" />
          <Tile label="Points at risk" value={s.pointsAtRisk.toLocaleString('en-US')} testId="tile-points" />
          <Tile label="Certificates expiring" value={String(s.certificatesExpiring)} testId="tile-certs" />
          <Tile label="New high-value offers" value={String(s.newHighValueOffers)} testId="tile-offers" />
        </div>
      </section>

      <Panel title={brief ? "Today's priorities" : 'Top 10 actions'} data-testid="chief-top" action={brief && s.totalActions > HOME_ACTIONS ? <Link href="/action-center" className="text-sm font-medium text-brand-700 hover:underline">See all {s.totalActions}</Link> : undefined}>
        {d.top.length === 0 ? (
          <p className="text-sm text-slate-600">Nothing needs your attention. Check back tomorrow.</p>
        ) : (
          <ol className="space-y-2" data-testid="chief-top-list">
            {(brief ? d.top.slice(0, HOME_ACTIONS) : d.top).map((i, n) => (
              <ExecItemCard key={i.id} i={i} rank={n + 1} />
            ))}
          </ol>
        )}
        {d.hidden > 0 && (
          <p className="mt-2 text-xs text-slate-600">
            {d.hidden} item{d.hidden === 1 ? '' : 's'} you put aside {d.hidden === 1 ? 'is' : 'are'} hidden.
          </p>
        )}
      </Panel>

      {!brief && <ActionCenterPanel center={d.center} />}

      {!brief && <Panel title="Value recovery" data-testid="chief-recovery">
        <div id="recovery" />
        <p className="text-sm font-medium text-slate-900" data-testid="recovery-headline">
          {d.recovery.headline}
        </p>
        {d.recovery.recoveredCents > 0 && <p className="text-xs text-slate-600">You have already saved {money(d.recovery.recoveredCents)} that was at risk.</p>}
        <div className="mt-3 grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Lost so far</h3>
            {d.recovery.lines.length === 0 ? (
              <p className="mt-1 text-sm text-slate-600">Nothing lost.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-sm" data-testid="recovery-lost">
                {d.recovery.lines.map((l) => (
                  <li key={l.label} className="flex justify-between gap-2">
                    <span className="min-w-0 truncate">{l.label}</span>
                    <span className="font-medium">{money(l.cents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Can still be saved</h3>
            {d.recovery.recoverable.length === 0 ? (
              <p className="mt-1 text-sm text-slate-600">Nothing is at risk.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-sm" data-testid="recovery-recoverable">
                {d.recovery.recoverable.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2">
                    <a href={r.href} className="min-w-0 flex-1 truncate underline-offset-2 hover:underline">
                      {r.title}
                    </a>
                    <Badge tone={r.band === 'CRITICAL' ? 'red' : r.band === 'HIGH' ? 'amber' : 'slate'}>{money(r.cents)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Panel>}
    </div>
  );
}
