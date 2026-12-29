'use client';

import { useEffect, useState } from 'react';
import { ErrorText, Panel, Spinner } from '@/components/ui';
import { companionFile, type Companion } from '@/lib/extension-setup';
import { useAuthedQuery } from '@/lib/queries';

interface Version {
  version: string;
  commit: string | null;
  builtAt: string | null;
  startedAt: string;
  migration: string | null;
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Not recorded');

/** Which PointWise this server runs, for the administrator (and for a bug report). */
export function AppVersion() {
  const v = useAuthedQuery<Version>(['admin', 'version'], '/admin/version');
  const [ext, setExt] = useState<Companion | null | undefined>(undefined);
  useEffect(() => {
    void companionFile().then(setExt);
  }, []);
  const rows: Array<[string, string]> = v.data
    ? [
        ['Code', v.data.commit ? v.data.commit.slice(0, 7) : 'Not recorded'],
        ['Built', when(v.data.builtAt)],
        ['Running since', when(v.data.startedAt)],
        ['Newest database change', v.data.migration ? v.data.migration.replace(/^\d+_/, '').replace(/_/g, ' ') : 'None'],
        ['Browser extension', ext === undefined ? '…' : ext ? ext.version : 'Not included'],
      ]
    : [];
  return (
    <Panel title="Version" data-testid="app-version">
      {v.isLoading && <Spinner label="Loading the version" />}
      <ErrorText error={v.error} />
      {v.data && (
        <>
          <p className="text-2xl font-semibold tabular-nums text-slate-900">PointWise {v.data.version}</p>
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {rows.map(([k, x]) => (
              <div key={k}>
                <dt className="text-slate-600">{k}</dt>
                <dd className="font-medium text-slate-900">{x}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Panel>
  );
}
