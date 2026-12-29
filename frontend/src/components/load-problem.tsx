'use client';

import { useEffect, useState } from 'react';
import { useQueryClient, type Query } from '@tanstack/react-query';
import { Button } from '@/components/ui';
import { ApiError } from '@/lib/api';

/** Answers a page expects and explains itself: not signed in, not allowed, needs Pro, nothing there. */
const EXPECTED = new Set([401, 402, 403, 404]);
const failed = (q: Query) => q.isActive() && q.state.status === 'error' && q.state.data === undefined && !(q.state.error instanceof ApiError && EXPECTED.has(q.state.error.status));

/**
 * The safety net under every page: when something on it couldn't be loaded and the page itself doesn't say so, this does, and offers
 * another try. A page that shows its own message is left alone.
 */
export function LoadProblem() {
  const client = useQueryClient();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const cache = client.getQueryCache();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      clearTimeout(timer);
      // after the page has drawn its own message, if it has one
      timer = setTimeout(() => setShow(cache.getAll().some(failed) && !document.querySelector('main [role="alert"]:not([data-net])')), 150);
    };
    look();
    const stop = cache.subscribe(look);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [client]);
  if (!show) return null;
  const retry = async () => {
    setBusy(true);
    await client.refetchQueries({ predicate: failed });
    setBusy(false);
  };
  return (
    <div role="alert" data-net data-testid="load-problem" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <span className="min-w-0 flex-1">Part of this page couldn’t be loaded.</span>
      <Button variant="secondary" loading={busy} onClick={() => void retry()}>
        Try again
      </Button>
    </div>
  );
}
