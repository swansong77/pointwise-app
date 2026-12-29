import Link from 'next/link';
import { ToolCards } from '@/components/tool-cards';

const OTHER = [
  ['/import', 'briefings', 'Import a spreadsheet', 'Bring in all your cards at once, or read the dates from a credit report.'],
  ['/loyalty', 'loyalty', 'Add your points', 'Airline, hotel and bank programs, with what expires and when.'],
  ['/settings/connections', 'settings', 'Keep it current', 'The browser extension and a mailbox update balances for you.'],
] as const;

/** Home before there is a card: what to do first, instead of a page of zeros. */
export function GettingStarted({ name }: { name?: string | null }) {
  return (
    <div className="space-y-4" data-testid="getting-started">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Welcome{name ? `, ${name.split(' ')[0]}` : ''}. Start with your cards</h2>
        <p className="mt-1 max-w-prose text-sm text-slate-700">
          Pick the cards you hold. PointWise then shows which one to use where, and warns you before a credit, a point balance or an annual fee surprises you.
        </p>
        <Link
          href="/wallet?welcome=1"
          className="mt-4 inline-flex rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          Add your first card
        </Link>
        <p className="mt-2 text-xs text-slate-600">It takes about a minute. No card numbers or passwords.</p>
      </section>
      <ToolCards tools={OTHER} label="Other ways to start" />
    </div>
  );
}
