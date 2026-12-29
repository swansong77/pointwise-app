import type { ReactNode } from 'react';
import { DEFAULT_SOURCE_URL } from '@/lib/site';

/** A link to a page of the documentation, which people read on the project's site: a path in the repository means nothing to them. */
export function GuideLink({ doc, children }: { doc: string; children: ReactNode }) {
  return (
    <a className="text-brand-700 underline" href={`${DEFAULT_SOURCE_URL}/blob/main/${doc}`} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
