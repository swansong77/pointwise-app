import Link from 'next/link';
import { PublicPage } from '@/components/public-page';
import { PLANS, price, PRICE_CENTS, TRIAL_DAYS } from '@/lib/plans';

export const metadata = { title: 'Plans' };

const ROWS: Array<{ label: string; free: string; pro: string }> = [
  { label: 'Cards in your wallet', free: `Up to ${PLANS.FREE.maxCards}`, pro: 'Unlimited' },
  { label: 'Offers you track', free: `Up to ${PLANS.FREE.maxTrackedOffers}`, pro: 'Unlimited' },
  { label: 'Household members', free: 'Just you', pro: 'Your whole household' },
  { label: 'Alerts for offers you describe', free: 'Not included', pro: 'Included' },
  { label: 'Compare a new card in the calculator', free: 'Not included', pro: 'Included' },
];

export default function PricingPage() {
  return (
    <PublicPage wide>
      <h1 className="text-4xl font-bold tracking-tight text-slate-900">Free on your own server</h1>
      <p className="mt-3 max-w-2xl text-base text-slate-600">
        Run PointWise yourself and both plans cost nothing: choose Pro in Settings. Everything not listed here, including benefits, points, statements and the browser extension, is the same on both.
      </p>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">What each plan includes</caption>
          <thead>
            <tr className="border-b border-slate-200 text-slate-900">
              <th scope="col" className="px-4 py-4 font-medium sm:px-6">
                <span className="sr-only">Feature</span>
              </th>
              <th scope="col" className="px-4 py-4 text-base font-semibold sm:px-6">
                Free
              </th>
              <th scope="col" className="bg-brand-50 px-4 py-4 text-base font-semibold text-brand-900 sm:px-6">
                Pro
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ROWS.map((r) => (
              <tr key={r.label}>
                <th scope="row" className="px-4 py-3.5 font-medium text-slate-800 sm:px-6">
                  {r.label}
                </th>
                <td className="px-4 py-3.5 text-slate-600 sm:px-6">{r.free}</td>
                <td className="bg-brand-50 px-4 py-3.5 text-slate-900 sm:px-6">{r.pro}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="mt-10 max-w-2xl">
        <h2 className="text-lg font-semibold text-slate-900">If someone else runs the server</h2>
        <p className="mt-2 text-slate-700">
          They may charge for Pro. The standard prices are {price(PRICE_CENTS.month)} a month, {price(PRICE_CENTS.year)} a year with a {TRIAL_DAYS}-day free trial, or {price(PRICE_CENTS.lifetime)} once. You see the price before you pay.
        </p>
        <h2 className="mt-8 text-lg font-semibold text-slate-900">Hosted by PointWise</h2>
        <p className="mt-2 text-slate-700">A hosted version, for people who don’t want to run a server, is planned. It isn’t available yet.</p>
        <Link href="/login" className="mt-8 inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700">
          Sign in to choose a plan
        </Link>
      </section>
    </PublicPage>
  );
}
