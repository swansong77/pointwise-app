'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useState } from 'react';
import { Button, ErrorText, Panel } from '@/components/ui';
import { money, shortDate } from '@/lib/format';
import { periodLabel } from '@/lib/portfolio';
import type { BenefitYear, BenefitYearRow, YearSegment } from '@/lib/portfolio-types';
import { useAuthedQuery } from '@/lib/queries';

const SHOWN = 8;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Where a moment falls in the year, 0 to 100; before and after the year are its ends. */
export function yearPercent(at: string, year: number): number {
  const from = Date.UTC(year, 0);
  const to = Date.UTC(year + 1, 0);
  return Math.min(100, Math.max(0, ((new Date(at).getTime() - from) / (to - from)) * 100));
}

/** "Mar 1 to Mar 31, 2026: missed, $4.00 of $10.00 used" */
export function segmentText(s: YearSegment): string {
  const what = { USED: 'used', MISSED: 'missed', OPEN: 'still open', LATER: 'not started' }[s.state];
  const part = s.state !== 'USED' && s.usedCents > 0 ? `, ${money(s.usedCents)} of ${money(s.amountCents)} used` : '';
  return `${shortDate(s.start)} to ${shortDate(s.lastDay)}: ${what}${part}`;
}

const FILL: Record<YearSegment['state'], string> = {
  USED: 'bg-brand-500',
  MISSED: 'year-missed border border-red-700',
  OPEN: 'bg-amber-500',
  LATER: 'bg-slate-200',
};

function Track({ row, year, today }: { row: BenefitYearRow; year: number; today: string }) {
  return (
    <div className="relative h-6">
      {row.segments.map((s) => {
        const left = yearPercent(s.start, year);
        const share = s.amountCents ? Math.round((s.usedCents / s.amountCents) * 100) : 0;
        return (
          <span
            key={s.start}
            title={segmentText(s)}
            data-state={s.state}
            className={clsx('absolute inset-y-0 overflow-hidden rounded', FILL[s.state])}
            style={{ left: `${left}%`, width: `calc(${yearPercent(s.end, year) - left}% - 2px)` }}
          >
            {s.state !== 'USED' && share > 0 && <span className="absolute inset-y-0 left-0 bg-brand-500" style={{ width: `${share}%` }} />}
          </span>
        );
      })}
      <span aria-hidden className="absolute -inset-y-1 w-0.5 bg-slate-700 sm:-inset-y-3" style={{ left: `${yearPercent(today, year)}%` }} />
    </div>
  );
}

const ROW = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_7.5rem] sm:items-center';

/** The calendar year at a glance: each credit's periods, used, missed, still open or not started, with a line at today. */
export function YearPanel() {
  const [all, setAll] = useState(false);
  const q = useAuthedQuery<BenefitYear>(['benefits', 'year'], '/benefits/year');
  if (q.error) return <ErrorText error={q.error} />;
  const d = q.data;
  if (!d?.rows.length) return null;
  // one or two more are not worth a button
  const long = d.rows.length > SHOWN + 2;
  const rows = all || !long ? d.rows : d.rows.slice(0, SHOWN);
  const now = yearPercent(d.today, d.year);
  return (
    <Panel
      title={`Your credits in ${d.year}`}
      data-testid="benefit-year"
      action={
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          {(['USED', 'MISSED', 'OPEN', 'LATER'] as const).map((s) => (
            <li key={s} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={clsx('h-3 w-5 rounded-sm', FILL[s])} />
              {{ USED: 'Used', MISSED: 'Missed', OPEN: 'Still open', LATER: 'Not started' }[s]}
            </li>
          ))}
        </ul>
      }
    >
      <div className={ROW} aria-hidden>
        <span className="hidden sm:block" />
        <div className="relative col-span-2 h-6 text-xs text-slate-600 sm:col-span-1">
          {MONTHS.map((m, i) => {
            const at = yearPercent(new Date(Date.UTC(d.year, i)).toISOString(), d.year);
            return (
              <span key={m} className={clsx('absolute', i % 2 === 1 && 'hidden sm:inline', at > now - 9 && at < now + 7 && 'invisible')} style={{ left: `${at}%` }}>
                {m}
              </span>
            );
          })}
          <span className="absolute -top-0.5 whitespace-nowrap rounded bg-slate-700 px-1.5 py-0.5 font-semibold" style={{ color: 'rgb(var(--c-surface))', left: `${now}%`, transform: `translateX(-${now}%)` }} data-testid="year-today">
            {shortDate(d.today).replace(/,.*/, '')}
          </span>
        </div>
      </div>
      <ul className="divide-y divide-slate-100">
        {rows.map((r) => (
          <li key={r.id} className={clsx(ROW, 'py-3')} data-testid="year-row">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900" title={r.name}>
                {r.name}
              </p>
              <p className="truncate text-xs text-slate-600">
                {money(r.amountPerPeriodCents)} · {periodLabel(r.period, r.periodMonths, r.basis)}
              </p>
              <Link href={`/wallet/${r.walletCard.id}`} className="block truncate text-xs text-brand-700 hover:underline">
                {r.walletCard.name}
                {r.walletCard.lastFour ? ` ••${r.walletCard.lastFour}` : ''}
              </Link>
            </div>
            <div className="order-last col-span-2 sm:order-none sm:col-span-1">
              <Track row={r} year={d.year} today={d.today} />
              <span className="sr-only">{r.segments.map(segmentText).join('; ')}</span>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p className="text-sm font-medium text-slate-900">{r.openCents > 0 ? `${money(r.openCents)} open` : r.missedCents > 0 ? 'Nothing open' : 'All used'}</p>
              {r.openCents > 0 && r.openUntil && <p>until {shortDate(r.openUntil)}</p>}
              {r.missedCents > 0 && <p>{money(r.missedCents)} missed</p>}
            </div>
          </li>
        ))}
      </ul>
      {long && (
        <Button variant="ghost" onClick={() => setAll(!all)} aria-expanded={all}>
          {all ? 'Show fewer' : `Show all ${d.rows.length} credits`}
        </Button>
      )}
      <p className="mt-3 flex flex-wrap gap-x-8 gap-y-1 border-t border-slate-200 pt-4 text-sm text-slate-700" data-testid="year-totals">
        <span>
          <strong className="text-xl text-slate-900">{money(d.totals.missedCents)}</strong> reset since January with no use recorded
        </span>
        <span>
          <strong className="text-xl text-slate-900">{money(d.totals.openCents)}</strong> can still be used
        </span>
      </p>
    </Panel>
  );
}
