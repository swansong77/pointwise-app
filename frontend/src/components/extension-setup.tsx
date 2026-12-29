'use client';

/**
 * Setup for the two PointWise browser extensions, in one place (Settings → Connections → Browser extensions):
 *  - PointWise Loyalty (extension/): loyalty balances, token scope loyalty;
 *  - PointWise Cards (extension-offers/): offers, benefit credits and statements, scopes offers:ingest + cards:ingest.
 * Each extension needs its own token. Other pages link here (EXTENSIONS_HREF).
 */
import Link from 'next/link';
import { useState } from 'react';
import { CopyText } from '@/components/copy-text';
import { GuideLink } from '@/components/guide-link';
import { Button, ErrorText, Field, Input, Panel, Select } from '@/components/ui';
import { shortDate } from '@/lib/format';
import type { ExtensionToken } from '@/lib/loyalty';
import { useApiMutation, useAuthedQuery } from '@/lib/queries';

export const EXTENSIONS_HREF = '/settings/connections#extensions';

interface Token {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
}

function TokenList({ tokens, onRevoke, testId }: { tokens: Token[]; onRevoke: (id: string) => void; testId: string }) {
  if (!tokens.length) return <p className="mt-3 text-xs text-slate-500">No tokens yet.</p>;
  return (
    <ul className="mt-3 divide-y divide-slate-100 text-sm" data-testid={testId}>
      {tokens.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center gap-2 py-2">
          <span className="font-medium">{t.name}</span>
          <code className="text-xs">{t.prefix}…</code>
          <span className="text-xs text-slate-600">
            {t.lastUsedAt ? `last used ${shortDate(t.lastUsedAt)}` : 'never used'}
            {t.expiresAt ? ` · expires ${shortDate(t.expiresAt)}` : ''}
          </span>
          <Button variant="ghost" className="ml-auto px-2 py-1 text-xs" onClick={() => window.confirm(`Revoke ${t.name}? The extension that uses this token stops working.`) && onRevoke(t.id)}>
            Revoke
          </Button>
        </li>
      ))}
    </ul>
  );
}

function Install({ folder, doc }: { folder: string; doc: string }) {
  return (
    <p className="mt-2 text-xs text-slate-600">
      Install: build it with <code>bash {folder}/build.sh</code>, load <code>{folder}/dist</code> at <code>chrome://extensions</code> (Developer mode → Load unpacked), then paste a token below into the extension’s Settings. <GuideLink doc={doc}>More about this extension</GuideLink>
    </p>
  );
}

const ONCE = 'mt-2 break-all rounded bg-amber-50 p-2 text-sm';

export function LoyaltyExtensionSetup() {
  const tokens = useAuthedQuery<ExtensionToken[]>(['loyalty', 'tokens'], '/loyalty/tokens');
  const [name, setName] = useState('My browser');
  const [shown, setShown] = useState<string | null>(null);
  const create = useApiMutation<void, { token: string }>(() => ({ path: '/loyalty/tokens', method: 'POST', body: { name } }), [['loyalty', 'tokens']]);
  const revoke = useApiMutation<string>((id) => ({ path: `/loyalty/tokens/${id}`, method: 'DELETE' }), [['loyalty', 'tokens']]);
  return (
    <Panel title="PointWise Loyalty extension" data-testid="extension-setup">
      <p className="text-sm text-slate-600">
        For loyalty programs (airlines, hotels, bank points). “Capture this page” reads the balance on a loyalty page you are viewing; “Refresh balances” opens your chosen programs’ account pages in your own browser and reads them when you are signed in. It never reads passwords or form fields, never types for you and never runs on a schedule.
      </p>
      <p className="mt-2 text-sm text-slate-600" data-testid="extension-refresh-methods">
        Bank points: American Express and Citi can be refreshed this way. Chase and Capital One are by hand only (their terms forbid scripts): open the page yourself and click “Capture this page”. <GuideLink doc="docs/internal/balance-refresh-research.md">Why</GuideLink>
      </p>
      <Install folder="extension" doc="docs/architecture/features/loyalty-extension.md" />
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <Field label="Token name" htmlFor="tk-name">
          <Input id="tk-name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Button onClick={() => create.mutate(undefined, { onSuccess: (r) => setShown(r.token) })} loading={create.isPending} disabled={!name.trim()} data-testid="create-token">
          Create Loyalty token
        </Button>
      </div>
      <ErrorText error={create.error ?? revoke.error} />
      {shown && (
        <p className={ONCE} role="status" data-testid="new-token">
          Copy this token now; it is shown once: <code>{shown}</code>
        </p>
      )}
      <TokenList tokens={tokens.data ?? []} onRevoke={(id) => revoke.mutate(id)} testId="token-list" />
    </Panel>
  );
}

export function CardsExtensionSetup() {
  const KEY = [['offer-automation']] as const;
  const tokens = useAuthedQuery<Token[]>(['offer-automation', 'tokens'], '/offer-automation/tokens');
  const create = useApiMutation<void, { token: string }>(() => ({ path: '/offer-automation/tokens', method: 'POST' }), KEY);
  const revoke = useApiMutation<string>((id) => ({ path: `/offer-automation/tokens/${id}`, method: 'DELETE' }), KEY);
  return (
    <Panel title="PointWise Cards extension" data-testid="cards-extension-setup">
      <p className="text-sm text-slate-600">
        For credit cards and banks. In the bank tab you have open, and only when you click, it reads the offers and benefit credits pages, adds the offers you select, and imports the statement you download or drop in. It never sees your password. The token can only send offers, credits and statements, and read your household’s card list (last digits only). Tokens made before the Cards extension work for offers only.
      </p>
      <Install folder="extension-offers" doc="docs/architecture/features/cards-extension.md" />
      <div className="mt-3">
        <Button onClick={() => create.mutate()} loading={create.isPending} data-testid="cards-create-token">
          Create Cards token
        </Button>
      </div>
      <ErrorText error={create.error ?? revoke.error} />
      {create.data && (
        <p className={ONCE} role="status" data-testid="token-once">
          Copy this token now; it is shown once: <code>{create.data.token}</code>
        </p>
      )}
      <TokenList tokens={tokens.data ?? []} onRevoke={(id) => revoke.mutate(id)} testId="cards-token-list" />
    </Panel>
  );
}

interface SetupLink {
  path: string;
  expiresAt: string;
}

/** A link that installs and connects the extension, for the owner's own browser or a household member's. Nothing to type for whoever opens it. */
export function CompanionExtensionSetup() {
  const KEY = [['companion']] as const;
  const tokens = useAuthedQuery<Array<Token & { profile: { nickname: string } | null }>>(['companion', 'tokens'], '/companion/tokens');
  const members = useAuthedQuery<Array<{ id: string; nickname: string }>>(['household', 'members'], '/household/members');
  const [who, setWho] = useState('');
  const link = useApiMutation<string, SetupLink>((profileId) => ({ path: '/companion/setup-links', method: 'POST', body: profileId ? { profileId } : {} }), KEY);
  const create = useApiMutation<void, { token: string }>(() => ({ path: '/companion/tokens', method: 'POST' }), KEY);
  const revoke = useApiMutation<string>((id) => ({ path: `/companion/tokens/${id}`, method: 'DELETE' }), KEY);
  const name = members.data?.find((m) => m.id === who)?.nickname;
  const url = link.data ? `${window.location.origin}${link.data.path}` : '';
  return (
    <Panel title="PointWise Companion" data-testid="companion-extension-setup">
      <p className="text-sm text-slate-600">
        One extension for everything: the best card at checkout, card offers, benefit credits, bank statements and loyalty balances. For Chrome and Edge on a computer.
      </p>
      <p className="mt-3 text-sm text-slate-700">Make a setup link and open it in the browser you want to connect. The page there explains each step. There is no address or password to type.</p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <Field label="Whose browser?" htmlFor="ext-who">
          <Select id="ext-who" value={who} onChange={(e) => { setWho(e.target.value); link.reset(); }} data-testid="ext-who">
            <option value="">Mine, for the whole household</option>
            {(members.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nickname}, only their own
              </option>
            ))}
          </Select>
        </Field>
        <Button onClick={() => link.mutate(who)} loading={link.isPending} data-testid="ext-make-link">
          Make a Setup Link
        </Button>
      </div>
      <ErrorText error={link.error ?? create.error ?? revoke.error} />
      {link.data && (
        <div className="mt-3 space-y-2 rounded-lg bg-brand-50 p-3 text-sm text-slate-800" role="status" data-testid="ext-link">
          <p>
            {name ? `Send this link to ${name}, to open on their computer. It shows and changes only ${name}’s cards, points and offers.` : 'Open this link in the browser you want to connect. Anyone who uses it sees your whole household, so don’t send it to others.'} It works once, until {shortDate(link.data.expiresAt)}.
          </p>
          <p>The computer must be able to open this PointWise address: on your home network, or with Tailscale if you use it.</p>
          <CopyText text={url} label="Copy the setup link" testId="ext-link-url" />
          <p>
            <a className="text-brand-700 underline" href={url} target="_blank" rel="noreferrer">
              Open it here
            </a>
          </p>
        </div>
      )}
      <h3 className="mt-5 text-sm font-medium text-slate-900">Connected browsers</h3>
      {tokens.data?.length ? (
        <ul className="mt-1 divide-y divide-slate-100 text-sm" data-testid="companion-token-list">
          {tokens.data.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="font-medium">{t.name}</span>
              <span className="text-xs text-slate-600">
                {t.profile ? `only ${t.profile.nickname}’s` : 'whole household'} · {t.lastUsedAt ? `last used ${shortDate(t.lastUsedAt)}` : 'never used'}
                {t.expiresAt ? ` · stays connected until ${shortDate(t.expiresAt)}, longer when used` : ''}
              </span>
              <Button variant="ghost" className="ml-auto px-2 py-1 text-xs" onClick={() => window.confirm(`Disconnect ${t.name}? The extension there stops working until it is connected again.`) && revoke.mutate(t.id)}>
                Disconnect
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-slate-500">None yet.</p>
      )}
      <details className="mt-4 text-sm text-slate-700">
        <summary className="cursor-pointer font-medium text-slate-900">For developers: load it from the source code</summary>
        <Install folder="extension-companion" doc="docs/architecture/features/pointwise-companion.md" />
        <Button className="mt-3" variant="secondary" onClick={() => create.mutate()} loading={create.isPending} data-testid="companion-create-token">
          Create Companion token
        </Button>
        {create.data && (
          <p className={ONCE} role="status" data-testid="companion-token-once">
            Copy this token now; it is shown once: <code>{create.data.token}</code>
          </p>
        )}
      </details>
    </Panel>
  );
}

/** For a member with their own sign-in: connects the browser they are using, for their own cards and points. */
export function MyBrowserSetup() {
  const link = useApiMutation<void, SetupLink>(() => ({ path: '/companion/my-setup-link', method: 'POST' }), []);
  return (
    <Panel title="Browser extension" data-testid="my-browser-setup">
      <p className="text-sm text-slate-700">PointWise Companion reads your offers and balances from your bank’s and programs’ pages when you click, and adds the card offers you choose. For Chrome and Edge on a computer.</p>
      <Button className="mt-3" loading={link.isPending} onClick={() => link.mutate(undefined, { onSuccess: (r) => window.location.assign(r.path) })} data-testid="my-browser-start">
        Set It Up on This Computer
      </Button>
      <ErrorText error={link.error} />
    </Panel>
  );
}

/** Unified PointWise Companion + legacy single-purpose extensions. */
export function ExtensionsSection() {
  return (
    <section id="extensions" className="scroll-mt-20 space-y-3" aria-labelledby="extensions-title">
      <div>
        <h2 id="extensions-title" className="text-lg font-semibold text-slate-900">Browser extensions</h2>
        <p className="text-sm text-slate-600">PointWise Companion reads the page you have open when you click it. It replaces the two older extensions.</p>
      </div>
      <CompanionExtensionSetup />
      <details className="rounded-2xl border border-slate-200 bg-white p-5" data-testid="older-extensions">
        <summary className="cursor-pointer text-sm font-medium text-slate-900">The older Loyalty and Cards extensions</summary>
        <p className="mt-2 text-sm text-slate-600">They still work. New installs should use PointWise Companion instead.</p>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <LoyaltyExtensionSetup />
          <CardsExtensionSetup />
        </div>
      </details>
    </section>
  );
}

/** A pointer left where the setup used to be. */
export function ExtensionsLink({ which }: { which: 'Loyalty' | 'Cards' }) {
  return (
    <Panel title="Browser extension">
      <p className="text-sm text-slate-700">
        Install the PointWise {which} extension and create its token in{' '}
        <Link className="text-brand-700 underline" href={EXTENSIONS_HREF} data-testid="extensions-link">
          Settings → Connections → Browser extensions
        </Link>
        .
      </p>
    </Panel>
  );
}
