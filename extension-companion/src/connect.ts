/**
 * Connects this browser. Opens by itself after installing.
 *  - A PointWise setup page is open (a link someone sent): one button.
 *  - Otherwise the person picks a server found on the home network, or types an address, signs in there and presses Connect.
 */
import { askAccess, chromeApi, loadSaved, serverOrigins, type Saved } from './actions.js';
import { esc } from './cards-capture.js';
import { normalizeServer } from './common/net.js';
import { findServers, localAddresses, placesAround, placesNearby, type FoundServer } from './find.js';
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
const go = $<HTMLButtonElement>('go');
const NO_ACCESS = 'Without permission PointWise can’t connect. Try again and choose Allow.';

async function openLink(server?: string): Promise<SetupLink | null> {
  for (const t of await chromeApi().tabs.query({})) {
    const l = setupLink(t.url);
    if (l && (!server || l.server === server)) return l;
  }
  return null;
}

/** Exchanges the code and keeps the connection. */
async function connect(link: SetupLink, saved: Saved): Promise<string | null> {
  say('Connecting…');
  const r = await claimSetup(link, browserName(navigator.userAgent));
  if (!r.ok) return r.message;
  const servers = serversAfter(link.server, saved.servers);
  await chromeApi().storage.local.set({ servers, server: servers[0], token: r.token, memberId: r.memberId, household: null, cardsHousehold: null, offerAccountFor: {}, cardFor: {} });
  go.hidden = true;
  $('choose').hidden = true;
  say('');
  show(r.for ? `You’re connected, ${r.for}` : 'You’re connected', 'Open your bank’s offers page or a points page, then click the puzzle piece at the top right of the browser and choose PointWise Companion. Tip: click the pin next to it, so its icon stays in sight. You can close this tab.');
  return null;
}

function fromLink(link: SetupLink, saved: Saved) {
  const other = saved.token && saved.servers.length && !saved.servers.includes(link.server) ? new URL(saved.servers[0]).host : null;
  show('Almost done', `Connect this browser to PointWise at ${new URL(link.server).host}?${other ? ` It is connected to ${other} now. This replaces that.` : ' Your browser asks once for permission: choose Allow.'}`);
  go.hidden = false;
  go.focus();
  go.addEventListener('click', () => {
    void (async () => {
      // asked first: the browser only shows its question right after the click
      if ((await askAccess(serverOrigins([link.server]))) !== true) return say(NO_ACCESS, 'error');
      go.disabled = true;
      const problem = await connect(link, saved);
      if (!problem) return;
      go.disabled = false;
      say(problem, 'error');
    })();
  });
}

function choose(saved: Saved) {
  const now = saved.token && saved.servers.length ? new URL(saved.servers[0]).host : null;
  show('Connect to PointWise', now ? `This browser is connected to ${now}. Choose another server to replace that.` : 'Is PointWise on your home network? Let the extension look for it. Were you sent a setup link? Open that instead.');
  $('choose').hidden = false;
  go.hidden = false;
  go.textContent = 'Continue';
  const find = $<HTMLButtonElement>('find');
  const address = $<HTMLInputElement>('address');
  let search: AbortController | null = null;
  let waiting = 0;

  const list = (servers: FoundServer[]) => {
    const picked = document.querySelector<HTMLInputElement>('#servers input:checked')?.value;
    $('found').hidden = !servers.length;
    $('servers').innerHTML = servers
      .map((s) => `<label class="server"><input type="radio" name="server" value="${esc(s.address)}"${s.opens ? '' : ' disabled'}${picked === s.address ? ' checked' : ''} /><span><strong>${esc(new URL(s.address).host)}</strong><span>${s.opens ? (saved.servers.includes(s.address) ? 'Connected now' : /\/\/localhost\b/.test(s.address) ? 'On this computer' : s.address.startsWith('http:') ? 'Home network only, not encrypted' : `Found at ${esc(new URL(s.at).host)}`) : 'This computer can’t open its address. If the server uses Tailscale, sign in to Tailscale here first.'}</span></span></label>`)
      .join('');
    // one server and nothing typed: it is the one
    const usable = servers.filter((s) => s.opens);
    const only = document.querySelector<HTMLInputElement>('#servers input:not(:disabled)');
    if (!picked && !address.value && usable.length === 1 && only) only.checked = true;
  };
  $('servers').addEventListener('change', () => { address.value = ''; say(''); });
  address.addEventListener('input', () => { say(''); document.querySelectorAll<HTMLInputElement>('#servers input').forEach((r) => { r.checked = false; }); });

  find.addEventListener('click', () => {
    if (search) return search.abort();
    const ctl = (search = new AbortController());
    say('');
    find.textContent = 'Stop Looking';
    $('finding').textContent = 'Looking for PointWise on your network. This takes about 15 seconds…';
    $('looking').hidden = false;
    list([]);
    void (async () => {
      const [addresses, tabs] = await Promise.all([localAddresses(), chromeApi().tabs.query({})]);
      const servers = await findServers(placesNearby(tabs), placesAround(addresses), { stop: ctl.signal, onFound: list, progress: (done, all) => { if (!ctl.signal.aborted) $('looking').textContent = `${Math.floor((done / all) * 100)} %`; } });
      const n = servers.length;
      $('finding').textContent = n ? `${n === 1 ? 'One server' : `${n} servers`} found. Choose only one you know: you sign in there next.` : ctl.signal.aborted ? 'Stopped.' : 'No PointWise found on this network. Is the server on, and this computer on the same Wi-Fi? A server that is reached only through Tailscale or the internet can’t be found this way: type its address.';
      $('looking').hidden = true;
      search = null;
      find.textContent = 'Look Again';
    })();
  });
  if (new URLSearchParams(location.search).has('find')) find.click();

  const start = async () => {
    const typed = address.value.trim();
    const raw = document.querySelector<HTMLInputElement>('#servers input:checked')?.value ?? typed;
    if (!raw) return say('Choose a server, or type its address.', 'error');
    const server = normalizeServer(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!server) return say('That address can’t be used. It starts with https://. Plain http:// works only on the home network.', 'error');
    if ((await askAccess(serverOrigins([server]))) !== true) return say(NO_ACCESS, 'error');
    search?.abort();
    go.disabled = true;
    say(`Go on in the page that opened: sign in to PointWise if it asks, then press Connect This Browser. This page waits.`);
    await chromeApi().tabs.create({ url: `${server}/extension/new`, active: true });
    const mine = ++waiting;
    // until the signed-in page hands over its one-time code; ten minutes is plenty
    for (let i = 0; i < 600 && mine === waiting; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const link = await openLink(server);
      if (!link) continue;
      const problem = await connect(link, saved);
      if (!problem) return;
      say(problem, 'error');
      break;
    }
    go.disabled = false;
    if ($('status').className !== 'error') say('That took too long. Press Continue to try again.', 'error');
  };
  go.addEventListener('click', () => void start());
  $('choose').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!go.disabled) void start();
  });
}

void (async () => {
  const [link, saved] = [await openLink(), await loadSaved()];
  if (link) fromLink(link, saved);
  else choose(saved);
})();
