'use client';

import { useSession } from 'next-auth/react';
import { useState } from 'react';
import { Button, ErrorText, Field, Select, Spinner } from '@/components/ui';
import { useApiMutation, useAuthedQuery } from '@/lib/queries';

interface SetupLink {
  path: string;
}
/** The extension is installed and waiting: the setup page then only says so, without the steps for installing. */
const go = (l: SetupLink) => window.location.replace(l.path.replace('/extension#', '/extension?installed#'));

/** Whose browser this is, and the go-ahead of someone who is signed in. The extension in this browser picks up the rest. */
export function ConnectBrowser() {
  const { data: session, status } = useSession();
  const member = session?.user.member;
  const owner = status === 'authenticated' && !member;
  const members = useAuthedQuery<Array<{ id: string; nickname: string }>>(['household', 'members'], '/household/members', { enabled: owner });
  const [who, setWho] = useState('');
  const mine = useApiMutation<void, SetupLink>(() => ({ path: '/companion/my-setup-link', method: 'POST' }), []);
  const any = useApiMutation<string, SetupLink>((profileId) => ({ path: '/companion/setup-links', method: 'POST', body: profileId ? { profileId } : {} }), [['companion']]);
  if (status !== 'authenticated') return <Spinner label="Checking your sign-in" />;
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Connect this browser</h1>
      <p className="text-lg text-slate-700">
        {member ? `The PointWise extension in this browser will show and change ${member.nickname}’s cards, points and offers.` : 'Choose what the PointWise extension in this browser may show and change.'}
      </p>
      {owner && (
        <Field label="Whose browser is this?" htmlFor="cb-who">
          <Select id="cb-who" value={who} onChange={(e) => setWho(e.target.value)} data-testid="cb-who">
            <option value="">Mine, for the whole household</option>
            {(members.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nickname}, only their own
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Button loading={mine.isPending || any.isPending} onClick={() => (member ? mine.mutate(undefined, { onSuccess: go }) : any.mutate(who, { onSuccess: go }))} data-testid="cb-connect">
        Connect This Browser
      </Button>
      <ErrorText error={mine.error ?? any.error} />
      <p className="text-sm text-slate-600">Didn’t start this from the PointWise extension? Then close this page.</p>
    </div>
  );
}
