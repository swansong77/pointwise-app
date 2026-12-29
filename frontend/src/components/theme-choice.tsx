'use client';

import clsx from 'clsx';
import { Panel } from '@/components/ui';
import { THEMES } from '@/lib/theme';
import { setTheme, useTheme } from '@/lib/use-theme';

/** Light, dark or match the device; it changes at once. */
export function ThemeChoice({ compact }: { compact?: boolean }) {
  const theme = useTheme();
  return (
    <div role="group" aria-label="Appearance" className={clsx('gap-1 rounded-xl bg-slate-100 p-1', compact ? 'flex' : 'inline-flex flex-wrap')} data-testid="theme-choice">
      {THEMES.map(([t, label]) => (
        <button
          key={t}
          type="button"
          aria-pressed={theme === t}
          onClick={() => setTheme(t)}
          className={clsx(
            'whitespace-nowrap rounded-lg text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
            compact ? 'flex-1 px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm',
            theme === t ? 'bg-raised font-semibold text-slate-900 shadow-sm' : 'hover:text-slate-900',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function AppearancePanel() {
  return (
    <Panel title="Appearance" data-testid="appearance">
      <ThemeChoice />
      <p className="mt-2 text-xs text-slate-600">Applies to this browser. “Match device” follows your phone’s or computer’s own light and dark setting.</p>
    </Panel>
  );
}
