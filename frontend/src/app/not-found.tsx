import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicPage } from '@/components/public-page';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <PublicPage>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Page not found</h1>
      <p className="mt-3 text-slate-600">The address may have a typo, or the page has moved.</p>
      <p className="mt-6">
        <Link href="/dashboard" className="inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700">
          Go to your home page
        </Link>
      </p>
    </PublicPage>
  );
}
