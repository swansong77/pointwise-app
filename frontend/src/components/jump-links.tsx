/** Chips that jump to the parts of a long page. */
export function JumpLinks({ links, testId }: { links: ReadonlyArray<readonly [href: string, label: string]>; testId?: string }) {
  return (
    <nav aria-label="On this page" className="flex flex-wrap gap-2 text-sm" data-testid={testId}>
      {links.map(([href, label]) => (
        <a
          key={href}
          href={href}
          className="rounded-full border border-slate-300 bg-white px-3 py-1 text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
