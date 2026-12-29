'use client';

import { Button, Panel } from '@/components/ui';

/** One page failed: the menus stay, and the person can try again. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Panel title="This page couldn't be shown" data-testid="page-error">
      <p className="text-sm text-slate-700">Something went wrong on this page. Your data is safe. Try again, or open another page from the menu.</p>
      <p className="mt-4">
        <Button onClick={reset}>Try again</Button>
      </p>
    </Panel>
  );
}
