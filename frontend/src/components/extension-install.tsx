'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { CopyText } from '@/components/copy-text';
import { Icon } from '@/components/icon';
import { Spinner } from '@/components/ui';
import { apiFetch, json } from '@/lib/api';
import { browserKind, codeFrom, companionFile, DEV_MODE_AT, EXTENSIONS_PAGE, type BrowserKind, type Companion, type LinkState } from '@/lib/extension-setup';

interface Status {
  state: LinkState;
  for: string | null;
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5" data-testid="setup-step">
      <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 text-base font-semibold text-[#fff]">
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-3 text-base leading-relaxed text-slate-700">
        <h2 className="pt-1 text-lg font-semibold text-slate-900">{title}</h2>
        {children}
      </div>
    </li>
  );
}

/** What the switch looks like, so it is easy to spot on the real page. */
const Switch = () => (
  <span aria-hidden="true" className="inline-flex items-center gap-3 rounded-lg border border-slate-300 bg-raised px-3 py-2 text-sm text-slate-900">
    Developer mode
    <span className="inline-flex h-5 w-9 items-center rounded-full bg-brand-600 p-0.5">
      <span className="ml-auto h-4 w-4 rounded-full bg-[#fff]" />
    </span>
  </span>
);

const Note = ({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) => (
  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-base leading-relaxed text-slate-700" role="status" data-testid={testId}>
    <p className="text-xl font-semibold text-slate-900">{title}</p>
    {children}
  </div>
);

/** Installing the browser extension for people who never did such a thing: five steps, nothing to type. */
export function ExtensionInstall() {
  const [kind, setKind] = useState<BrowserKind | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [first, setFirst] = useState<LinkState | null>(null);
  const [offline, setOffline] = useState(false);
  const [file, setFile] = useState<Companion | null | undefined>(undefined);
  /** opened for an extension that is installed and waiting (/extension/new) */
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    setKind(browserKind(navigator.userAgent, navigator.maxTouchPoints));
    setCode(codeFrom(window.location.hash));
    void companionFile().then(setFile);
    if (!new URLSearchParams(window.location.search).has('installed')) return;
    setWaiting(true);
    const t = setTimeout(() => setWaiting(false), 20_000); // nobody came: show the steps
    return () => clearTimeout(t);
  }, []);

  // asks until the browser is connected, so this page can say so
  const done = status?.state === 'USED' || status?.state === 'EXPIRED' || status?.state === 'UNKNOWN';
  useEffect(() => {
    if (!code || done) return;
    let live = true;
    const ask = () => {
      if (document.visibilityState === 'hidden') return;
      apiFetch<Status>('/companion/setup/status', { method: 'POST', ...json({ code }) }).then(
        (s) => {
          if (!live) return;
          setOffline(false);
          setStatus(s);
          setFirst((f) => f ?? s.state);
          // a used code has no business in the address bar, nor in front of the extension
          if (s.state === 'USED') window.history.replaceState(null, '', '/extension');
        },
        () => live && setOffline(true),
      );
    };
    ask();
    const t = setInterval(ask, 3000);
    document.addEventListener('visibilitychange', ask);
    return () => {
      live = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', ask);
    };
  }, [code, done]);

  if (!kind || file === undefined || (code && !status && !offline)) return <Spinner label="Loading the setup steps" />;

  const who = status?.for;
  const heading = <h1 className="text-3xl font-bold tracking-tight text-slate-900">{code ? `${who ? `${who}, set` : 'Set'} up PointWise in your browser` : 'Install or update the browser extension'}</h1>;

  if (status?.state === 'USED' && first === 'OPEN')
    return (
      <Note title={who ? `You’re connected, ${who}` : 'You’re connected'} testId="setup-connected">
        <p>PointWise now works in this browser. To use it, open your bank’s offers page or a points page, click the puzzle piece at the top right of the browser and choose PointWise Companion.</p>
        <p>You can close this page.</p>
      </Note>
    );
  if (code && status && status.state !== 'OPEN')
    return (
      <Note title={status.state === 'USED' ? 'This link was used already' : status.state === 'EXPIRED' ? 'This link has expired' : 'This link doesn’t work'} testId="setup-bad-link">
        <p>{status.state === 'USED' ? 'If that was you, you’re done. For another browser, ask' : 'Ask'} the person who sent it for a new one. They find it in PointWise under Settings, Connections.</p>
      </Note>
    );

  if (code && waiting)
    return (
      <Note title="Connecting this browser" testId="setup-connecting">
        <Spinner label="One moment" />
      </Note>
    );

  const here = typeof window === 'undefined' ? '' : window.location.href;
  if (kind === 'phone' || kind === 'other')
    return (
      <div className="space-y-6">
        {heading}
        <Note title={kind === 'phone' ? 'Open this link on your computer' : 'Open this link in Chrome or Edge'} testId="setup-wrong-browser">
          <p>{kind === 'phone' ? 'The extension works in Chrome and Edge on a computer, not on a phone or tablet. Send yourself this link:' : 'The extension installs in Google Chrome or Microsoft Edge. Copy this link and open it there:'}</p>
          <CopyText text={here} label="Copy the link" />
        </Note>
      </div>
    );
  if (!file)
    return (
      <div className="space-y-6">
        {heading}
        <Note title="The extension isn’t on this server" testId="setup-no-file">
          <p>This PointWise was built without it. The person who runs the server can add it by updating PointWise.</p>
        </Note>
      </div>
    );

  return (
    <div className="space-y-6">
      {heading}
      <p className="text-lg text-slate-700">
        {code ? 'About three minutes, five steps. Nothing to type, and no password.' : 'Already installed? Do the same four steps with the new file. It takes the old one’s place, and your browser stays connected.'}
      </p>
      {offline && <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">PointWise doesn’t answer right now. Check your connection; this page tries again by itself.</p>}
      <ol className="space-y-4">
        <Step n={1} title="Download the extension">
          <a href="/downloads/pointwise-companion.zip" download className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-3 text-base font-semibold text-[#fff] hover:bg-brand-700" data-testid="setup-download">
            <Icon name="download" className="h-5 w-5" />
            Download
          </a>
          <p>Leave the file as it is. You don’t need to open it.</p>
        </Step>
        <Step n={2} title="Open the extensions page">
          <p>Copy this address. Open a new tab, paste it at the top and press Enter.</p>
          <CopyText text={EXTENSIONS_PAGE[kind]} label="Copy the address of the extensions page" testId="setup-address" />
        </Step>
        <Step n={3} title="Turn on Developer mode">
          <p>On that page, click the switch {DEV_MODE_AT[kind]} so that it’s on:</p>
          <Switch />
        </Step>
        <Step n={4} title="Drag the file onto that page">
          <p>Click the download arrow at the top right of the browser. Drag <strong>pointwise-companion.zip</strong> from there onto the extensions page and let go.</p>
          <p>PointWise Companion appears in the list.</p>
        </Step>
        {code && (
          <Step n={5} title="Click Connect">
            <p>A new page opens by itself. Click <strong>Connect</strong>, then <strong>Allow</strong>. That’s all.</p>
            <div data-testid="setup-waiting">
              <Spinner label="Waiting for your browser to connect" />
            </div>
          </Step>
        )}
      </ol>
      <details className="rounded-2xl border border-slate-200 bg-white p-5 text-base text-slate-700">
        <summary className="cursor-pointer font-medium text-slate-900">Something didn’t work</summary>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed">
          <li>
            <strong>Dropping the file does nothing, or downloads it again:</strong> check that Developer mode is on, reload the extensions page and try again.
          </li>
          <li>
            <strong>It still doesn’t work:</strong> unpack the file by double-clicking it, and move the folder to a place where it can stay, such as Documents. Then click <strong>Load unpacked</strong> on the extensions page and choose the folder.
          </li>
          {code && (
            <li>
              <strong>No page opened after step 4:</strong> come back to this tab, click the puzzle piece at the top right of the browser, then PointWise Companion.
            </li>
          )}
          <li>
            <strong>There is no Developer mode switch:</strong> a work or school computer may not allow extensions. Use your own.
          </li>
        </ul>
      </details>
      <details className="rounded-2xl border border-slate-200 bg-white p-5 text-base text-slate-700">
        <summary className="cursor-pointer font-medium text-slate-900">What it can see</summary>
        <p className="mt-3 leading-relaxed">
          It reads a bank or points page only when you click, never passwords or what you type, and sends it to this PointWise and nowhere else.{who ? ` This link connects your browser as ${who}: it shows and changes only ${who}’s cards, points and offers.` : ''} The browser asks for permission for each site.
        </p>
      </details>
    </div>
  );
}
