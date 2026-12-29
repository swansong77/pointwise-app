import Link from 'next/link';
import { Icon } from '@/components/icon';

export type Tool = readonly [href: string, icon: string, label: string, about: string];

/** The pages of a section with what each is for: more than the tab's name says. */
export function ToolCards({ tools, label, testId }: { tools: readonly Tool[]; label: string; testId?: string }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={label} data-testid={testId}>
      {tools.map(([href, icon, name, about]) => (
        <li key={href}>
          <Link href={href} className="flex h-full gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-brand-300 hover:bg-brand-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <Icon name={icon} className="mt-0.5 h-5 w-5 text-brand-600" />
            <span>
              <span className="block text-sm font-medium text-slate-900">{name}</span>
              <span className="mt-0.5 block text-sm text-slate-600">{about}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
