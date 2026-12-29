'use client';

import { useState } from 'react';
import { Button } from '@/components/ui';

/** A short text to copy, in a box, with its button. Where the browser can't copy, the text is there to select. */
export function CopyText({ text, label, testId }: { text: string; label: string; testId?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <span className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 select-all break-all rounded-lg border border-slate-300 bg-raised px-3 py-2 text-base text-slate-900" data-testid={testId}>
        {text}
      </code>
      <Button
        variant="secondary"
        aria-label={label}
        onClick={() => void Promise.resolve(navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('no clipboard'))).then(() => setState('copied'), () => setState('failed'))}
      >
        {state === 'copied' ? 'Copied' : 'Copy'}
      </Button>
      <span role="status" className="text-sm text-slate-600">
        {state === 'failed' ? 'Select the text and copy it yourself.' : ''}
      </span>
    </span>
  );
}
