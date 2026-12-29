'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ThemeChoice } from '@/components/theme-choice';
import { initials } from '@/lib/format';

/** The signed-in person: who they are, their settings, and signing out. */
export function AccountMenu({ name, email, settingsHref, onSignOut }: { name?: string | null; email?: string | null; settingsHref: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  const item = 'block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';
  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="account-menu"
        aria-label={`Account: ${name || email || 'signed in'}`}
        data-testid="account-button"
        className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700 hover:bg-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        {initials(name ?? undefined, email ?? undefined)}
      </button>
      {open && (
        <div id="account-menu" className="absolute right-0 top-11 z-40 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-lg" data-testid="account-menu">
          <div className="border-b border-slate-100 px-3 pb-2 pt-1">
            {name && <p className="truncate text-sm font-medium text-slate-900">{name}</p>}
            {email && <p className="truncate text-xs text-slate-600">{email}</p>}
          </div>
          <div className="border-b border-slate-100 px-1 py-2">
            <ThemeChoice compact />
          </div>
          <div className="pt-1">
            <Link href={settingsHref} className={item} onClick={() => setOpen(false)}>
              Settings
            </Link>
            <button type="button" className={item} onClick={onSignOut} data-testid="sign-out">
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
