import Link from 'next/link';

const LINKS = [
  { href: '/pricing', label: 'Plans' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/support', label: 'Support' },
];

/** The footer of every public page, and of Settings. "Source code" goes to the address this server names (src/app/source/route.ts). */
export function SiteFooter({ className = '' }: { className?: string }) {
  return (
    <footer className={`text-sm text-slate-600 ${className}`} data-testid="site-footer">
      <nav aria-label="About PointWise">
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="hover:text-brand-700 hover:underline">
                {l.label}
              </Link>
            </li>
          ))}
          <li>
            <a href="/source" className="hover:text-brand-700 hover:underline">
              Source code
            </a>
          </li>
        </ul>
      </nav>
    </footer>
  );
}
