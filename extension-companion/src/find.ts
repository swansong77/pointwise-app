/**
 * Looks for PointWise on the home network, only when the person presses the button. A browser extension can't listen for
 * announcements, so it goes through every address of the network the computer is on (254 of them), in two steps:
 *
 *  1. A knock at the whole network at once: does anything react? This uses a WebSocket on purpose. Most addresses have no
 *     device, and Chrome keeps the slot of an unanswered request for half a minute even after it was cancelled. With ordinary
 *     requests all 256 slots fill up and the whole browser stops loading pages (measured in Chrome 159). WebSockets have
 *     slots of their own. After some failures Chrome holds each new one back for 1 to 5 seconds, so a knock waits longer.
 *  2. Those that reacted are asked for /discover, a few at a time. (An address without a device may "react" with a quick
 *     failure.) A PointWise answers extensions there with its address; a web page would be told nothing.
 *
 * Pure, apart from the functions passed in.
 */
import { isPrivateHost, normalizeServer } from './common/net.js';

export interface FoundServer {
  /** the address to connect to, as the server gives it */
  address: string;
  /** where it was found */
  at: string;
  /** this computer can open the address */
  opens: boolean;
}

/** The first three numbers of each home network this computer is on; the usual ones when the browser doesn't say. */
export function networksOf(addresses: string[]): string[] {
  const own = addresses.filter((a) => /^\d+\.\d+\.\d+\.\d+$/.test(a) && isPrivateHost(a) && !a.startsWith('127.') && !a.startsWith('169.254.'));
  // 172.17-172.31 is usually Docker's own network on this computer
  const nets = [...new Set(own.filter((a) => !/^172\.(1[7-9]|2\d|3[01])\./.test(a)).map((a) => a.split('.').slice(0, 3).join('.')))];
  return (nets.length ? nets : ['192.168.1', '192.168.0', '10.0.0']).slice(0, 3);
}

/** This computer's own addresses, from the browser's list for calls. Nothing is sent anywhere. */
export function localAddresses(ms = 1500): Promise<string[]> {
  return new Promise((resolve) => {
    const out = new Set<string>();
    if (typeof RTCPeerConnection === 'undefined') return resolve([]);
    const pc = new RTCPeerConnection({ iceServers: [] });
    const done = () => {
      pc.close();
      resolve([...out]);
    };
    const t = setTimeout(done, ms);
    pc.onicecandidate = (e) => {
      if (e.candidate?.address) out.add(e.candidate.address);
      if (!e.candidate) {
        clearTimeout(t);
        done();
      }
    };
    pc.createDataChannel('x');
    void pc.createOffer().then((o) => pc.setLocalDescription(o), done);
  });
}

/** Asked right away: PointWise pages that are open, and this computer (3000: one started with start.sh to try it out). */
export function placesNearby(openTabs: Array<{ url?: string; title?: string }> = []): string[] {
  const tabs = openTabs.filter((t) => /PointWise$/.test(t.title ?? '')).map((t) => normalizeServer(t.url ?? '')).filter((x): x is string => !!x);
  return [...new Set([...tabs, 'http://localhost:3000', 'http://localhost'])];
}

/** Every other address of the network, port 80, where an installed server listens. The computer's own is asked as localhost. */
export const placesAround = (addresses: string[]): string[] =>
  networksOf(addresses).flatMap((n) => Array.from({ length: 254 }, (_, i) => `${n}.${i + 1}`)).filter((ip) => !addresses.includes(ip)).map((ip) => `http://${ip}`);

/** Does anything react at this address? An open connection and a refusal both count; silence doesn't. */
export function knock(place: string, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    let ws: WebSocket | null = null;
    const end = (reacted: boolean) => {
      clearTimeout(t);
      resolve(reacted);
      try {
        ws?.close();
      } catch {
        // closed already
      }
    };
    const t = setTimeout(() => end(false), ms);
    try {
      ws = new WebSocket(`${place.replace(/^http/, 'ws')}/discover`);
      ws.onopen = ws.onerror = () => end(true);
    } catch {
      end(false);
    }
  });
}

/** The answer of /discover, or null when something else runs there. */
export async function askOne(place: string, fetchFn: typeof fetch, ms: number, stop?: AbortSignal): Promise<{ address: string } | null> {
  try {
    const signal = stop ? AbortSignal.any([stop, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms);
    const r = await fetchFn(`${place}/discover`, { method: 'POST', cache: 'no-store', credentials: 'omit', signal });
    if (!r.ok || !/json/.test(r.headers.get('content-type') ?? '')) return null;
    const b = (await r.json()) as { app?: unknown; address?: unknown };
    if (b?.app !== 'pointwise') return null;
    const said = typeof b.address === 'string' ? normalizeServer(b.address) : null;
    const loop = (s: string) => /^https?:\/\/(localhost|127\.)/.test(s);
    // a trial server calls itself "localhost", which is right only on its own computer
    return { address: !said || (loop(said) && !loop(place)) ? place : said };
  } catch {
    return null;
  }
}

export interface FindOptions {
  fetchFn?: typeof fetch;
  knockFn?: (place: string, ms: number) => Promise<boolean>;
  onFound?: (list: FoundServer[]) => void;
  progress?: (done: number, all: number) => void;
  stop?: AbortSignal;
  /** for the tests */
  now?: () => number;
}

/** One network: Chrome allows 255 WebSockets that are still connecting. */
const KNOCKS_AT_ONCE = 254;
/** Chrome's longest delay (5 s) and time for the answer. */
const KNOCK_MS = 7000;
/** A server on the home network answers within 50 ms. */
const ANSWER_MS = 1000;
/** Its real address may be further away (Tailscale). */
const OPEN_MS = 5000;
const ASK_AT_ONCE = 24;
/** A stop for a network where everything reacts and nothing answers: each silence may hold one of the browser's 256 slots. */
const MAX_SILENT = 200;

/** Reports servers as they turn up, and checks that this computer can open the address each one gives. */
export async function findServers(nearby: string[], around: string[], o: FindOptions = {}): Promise<FoundServer[]> {
  const { fetchFn = fetch, knockFn = knock, stop, now = () => performance.now() } = o;
  const found = new Map<string, FoundServer>();
  let silent = 0;
  const ask = async (at: string, ms = ANSWER_MS) => {
    const t = now();
    const a = await askOne(at, fetchFn, ms, stop);
    if (!a && now() - t >= ms) silent++;
    if (!a || found.has(a.address)) return;
    const f: FoundServer = { address: a.address, at, opens: a.address === at };
    found.set(a.address, f);
    if (!f.opens) f.opens = (await askOne(a.address, fetchFn, OPEN_MS, stop))?.address === a.address;
    if (!stop?.aborted) o.onFound?.([...found.values()]);
  };
  const queue: string[] = [];
  let asking = 0;
  let idle: (() => void) | null = null;
  const pump = () => {
    while (asking < ASK_AT_ONCE && queue.length && silent < MAX_SILENT && !stop?.aborted) {
      asking++;
      void ask(queue.shift()!).finally(() => {
        asking--;
        pump();
      });
    }
    if (!asking) idle?.();
  };
  let done = 0;
  const first = Promise.all(nearby.map((at) => ask(at, OPEN_MS)));
  for (let i = 0; i < around.length && !stop?.aborted; i += KNOCKS_AT_ONCE) {
    const knocks = around.slice(i, i + KNOCKS_AT_ONCE).map(async (place) => {
      if (await knockFn(place, KNOCK_MS)) {
        queue.push(place);
        pump();
      }
      o.progress?.(++done, around.length);
    });
    // Stop doesn't wait for the last knocks
    await Promise.race([Promise.all(knocks), new Promise((r) => stop?.addEventListener('abort', r, { once: true }))]);
  }
  await first;
  if (asking && !stop?.aborted) await new Promise<void>((r) => { idle = r; pump(); });
  return [...found.values()];
}
