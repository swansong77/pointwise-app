import { describe, expect, it, vi } from 'vitest';
import { discoverAnswer } from '@/lib/discover';
import { askOne, findServers, networksOf, placesAround, placesNearby, type FoundServer } from '../../extension-companion/src/find';

const EXT = 'chrome-extension://abcdefghijklmnop';
const HOME = 'https://home.example.ts.net';
/** a pretend network: what answers where; anything else doesn't answer at all */
const network = (at: Record<string, () => Response>) =>
  vi.fn(async (u: string | URL | Request) => {
    const place = String(u).replace(/\/discover$/, '');
    if (!at[place]) throw new TypeError('Failed to fetch');
    return at[place]();
  }) as unknown as typeof fetch;
const pointwise = (address: string | null) => () => Response.json({ app: 'pointwise', address });

describe('a server asked by a search', () => {
  it('tells an extension its address, and a web page nothing', async () => {
    const r = discoverAnswer(EXT, `${HOME}/some/path`);
    expect([r.status, r.headers.get('access-control-allow-origin'), await r.json()]).toEqual([200, EXT, { app: 'pointwise', address: HOME }]);
    for (const origin of [null, 'https://evil.example', 'null', 'chrome-extension://a/b', 'https://chrome-extension://x']) {
      const no = discoverAnswer(origin, HOME);
      expect([no.status, no.headers.get('access-control-allow-origin'), await no.text()]).toEqual([404, null, 'Not found']);
    }
    expect(await discoverAnswer(EXT, undefined).json()).toEqual({ app: 'pointwise', address: null });
  });
});

describe('searching the home network', () => {
  it('asks the network this computer is on, not Docker’s or Tailscale’s', () => {
    expect(networksOf(['192.168.7.20', '172.18.0.1', '100.73.1.2', 'fd7a::1', '3f2a.local'])).toEqual(['192.168.7']);
    expect(networksOf(['10.0.5.9', '10.0.5.10', '192.168.1.4'])).toEqual(['10.0.5', '192.168.1']);
    expect(networksOf([])).toEqual(['192.168.1', '192.168.0', '10.0.0']);
  });
  it('asks open PointWise pages and this computer first, then the rest of the network, and nobody else', () => {
    expect(placesNearby([{ url: `${HOME}/wallet`, title: 'Wallet · PointWise' }, { url: 'https://bank.example/', title: 'My bank' }])).toEqual([HOME, 'http://localhost:3000', 'http://localhost']);
    const around = placesAround(['192.168.7.20']);
    expect(around).toHaveLength(253);
    expect([around.includes('http://192.168.7.20'), around.includes('http://192.168.7.254')]).toEqual([false, true]);
  });
  it('lists a server once, under the address it gives, when this computer can open it', async () => {
    const answers = { 'http://192.168.7.97': pointwise(HOME), 'http://192.168.7.98': pointwise(HOME), [HOME]: pointwise(HOME), 'http://192.168.7.1': () => new Response('<html>router</html>', { headers: { 'content-type': 'text/html' } }) };
    const f = network(answers);
    const seen: number[] = [];
    const list = await findServers([], placesAround(['192.168.7.20']), { fetchFn: f, knockFn: async (p) => p in answers, onFound: (l) => seen.push(l.length) });
    expect(list).toEqual<FoundServer[]>([{ address: HOME, at: 'http://192.168.7.97', opens: true }]);
    expect(seen).toEqual([1]);
    // silent addresses only get the knock: an ordinary request to each would block the browser
    expect(vi.mocked(f).mock.calls).toHaveLength(4);
  });
  it('asks with POST, which always names the asker', async () => {
    const f = network({});
    await askOne('http://192.168.7.5', f, 100);
    expect(vi.mocked(f).mock.calls[0]).toMatchObject(['http://192.168.7.5/discover', { method: 'POST', credentials: 'omit' }]);
  });
  it('says when the address can’t be opened from here (no Tailscale)', async () => {
    expect(await findServers(['http://192.168.7.97'], [], { fetchFn: network({ 'http://192.168.7.97': pointwise(HOME) }) })).toEqual([{ address: HOME, at: 'http://192.168.7.97', opens: false }]);
  });
  it('uses the place itself for a trial server, and refuses an address that is not acceptable', async () => {
    expect(await askOne('http://192.168.7.5:3000', network({ 'http://192.168.7.5:3000': pointwise('http://localhost:3000') }), 100)).toEqual({ address: 'http://192.168.7.5:3000' });
    expect(await askOne('http://localhost:3000', network({ 'http://localhost:3000': pointwise('http://localhost:3000') }), 100)).toEqual({ address: 'http://localhost:3000' });
    for (const bad of ['http://evil.example', 'javascript:alert(1)']) expect(await askOne('http://192.168.7.5', network({ 'http://192.168.7.5': pointwise(bad) }), 100)).toEqual({ address: 'http://192.168.7.5' });
    expect(await askOne('http://192.168.7.5', network({ 'http://192.168.7.5': () => Response.json({ app: 'other' }) }), 100)).toBeNull();
  });
  it('stops when told to', async () => {
    const stop = new AbortController();
    let knocks = 0;
    const list = await findServers([], placesAround(['192.168.7.20', '10.0.0.2']), { fetchFn: network({}), stop: stop.signal, knockFn: async () => { if (++knocks === 5) stop.abort(); return false; } });
    expect(list).toEqual([]);
    expect(knocks).toBeLessThanOrEqual(128);
  });
});
