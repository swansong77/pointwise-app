import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/logo';
import { SiteFooter } from '@/components/site-footer';

/** The frame of the public pages: logo, the way in, the content and the footer. */
export function PublicPage({ children, wide = false, signIn = true }: { children: ReactNode; wide?: boolean; signIn?: boolean }) {
  return (
    <div className={`mx-auto flex min-h-screen flex-col px-6 py-8 sm:py-12 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
      <header className="flex items-center justify-between gap-4">
        <Link href="/" aria-label="PointWise home">
          <Logo size="md" />
        </Link>
        {signIn && (
          <Link href="/login" className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">
            Sign in
          </Link>
        )}
      </header>
      <main className="flex-1 py-10">{children}</main>
      <SiteFooter className="border-t border-slate-200 pt-6" />
    </div>
  );
}

export function TextPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <PublicPage>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
      <p className="mt-3 text-slate-600">{intro}</p>
      <div className="mt-8 space-y-8">{children}</div>
    </PublicPage>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <div className="mt-2 space-y-3 leading-relaxed text-slate-700 [&_a]:font-medium [&_a]:text-brand-700 [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">{children}</div>
    </section>
  );
}
