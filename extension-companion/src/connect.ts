/** The page that opens by itself after installing, when a PointWise setup page is open: one button, and the browser is connected. */
import { askAccess, chromeApi, loadSaved, serverOrigins } from './actions.js';
import { browserName, claimSetup, serversAfter, setupLink, type SetupLink } from './setup.js';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const show = (title: string, text: string) => {
  $('title').textContent = title;
  $('text').textContent = text;
};
const say = (text: string, kind: 'ok' | 'error' | 'info' = 'info') => {
  $('status').textContent = text;
  $('status').className = kind;
};

async function openLink(): Promise<SetupLink | null> {
  for (const t of await chromeApi().tabs.query({})) {
    const l = setupLink(t.url);
    if (l) return l;
  }
  return null;
}

void (async () => {
  const link = await openLink();
  const go = $<HTMLButtonElement>('go');
  if (!link) return show('Open your setup link', 'Open the link you were sent in this browser, then click the PointWise icon at the top right.');
  const saved = await loadSaved();
  const other = saved.token && saved.servers.length && !saved.servers.includes(link.server) ? new URL(saved.servers[0]).host : null;
  show('Almost done', `Connect this browser to PointWise at ${new URL(link.server).host}?${other ? ` It is connected to ${other} now. This replaces that.` : ' Your browser asks once for permission: choose Allow.'}`);
  go.hidden = false;
  go.focus();
  go.addEventListener('click', () => {
    void (async () => {
      // asked first: the browser only shows its question right after the click
      if ((await askAccess(serverOrigins([link.server]))) !== true) return say('Without permission PointWise can’t connect. Click Connect again and choose Allow.', 'error');
      go.disabled = true;
      say('Connecting…');
      const r = await claimSetup(link, browserName(navigator.userAgent));
      if (!r.ok) {
        go.disabled = false;
        return say(r.message, 'error');
      }
      const servers = serversAfter(link.server, saved.servers);
      await chromeApi().storage.local.set({ servers, server: servers[0], token: r.token, memberId: r.memberId, household: null, cardsHousehold: null, offerAccountFor: {}, cardFor: {} });
      go.hidden = true;
      say('');
      show(r.for ? `You’re connected, ${r.for}` : 'You’re connected', 'Open your bank’s offers page or a points page, then click the puzzle piece at the top right of the browser and choose PointWise Companion. Tip: click the pin next to it, so its icon stays in sight. You can close this tab.');
    })();
  });
})();
