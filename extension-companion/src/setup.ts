/**
 * Connecting without typing anything. The household owner sends a one-time link, https://your-server/extension#code. The
 * extension sees that page open in a tab, asks once, and exchanges the code for its own token. Pure, apart from `fetchFn`.
 */
import { normalizeServer } from './common/net.js';

export interface SetupLink {
  server: string;
  code: string;
}

/** The setup link in a tab's address, or null. Only https, or plain http on the home network, as for any PointWise address. */
export function setupLink(url: string | undefined): SetupLink | null {
  try {
    const u = new URL(url ?? '');
    const code = u.hash.slice(1);
    const server = normalizeServer(u.origin);
    return server && u.pathname.replace(/\/$/, '') === '/extension' && /^[A-Za-z0-9_-]{32}$/.test(code) ? { server, code } : null;
  } catch {
    return null;
  }
}

/** "Chrome on Mac": how the connection is named in PointWise. */
export function browserName(ua: string): string {
  const b = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${b} on ${os}` : b;
}

const ask = async (link: SetupLink, step: 'status' | 'claim', body: object, fetchFn: typeof fetch) => {
  const r = await fetchFn(`${link.server}/api/v1/companion/setup/${step}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: link.code, ...body }) });
  return { ok: r.ok, body: (await r.json().catch(() => ({}))) as Record<string, unknown> };
};

export type Claim = { ok: true; token: string; memberId: string | null; for: string | null } | { ok: false; message: string };

export async function claimSetup(link: SetupLink, browser: string, fetchFn: typeof fetch = fetch): Promise<Claim> {
  try {
    const { ok, body } = await ask(link, 'claim', { browser }, fetchFn);
    if (!ok || typeof body.token !== 'string') return { ok: false, message: typeof body.message === 'string' ? body.message : 'PointWise did not accept this link. Ask for a new one.' };
    return { ok: true, token: body.token, memberId: typeof body.memberId === 'string' ? body.memberId : null, for: typeof body.for === 'string' ? body.for : null };
  } catch {
    return { ok: false, message: 'PointWise did not answer. Check that the page you were sent still opens, then try again.' };
  }
}

/** The addresses to keep: this server first; the others only when they are the same household's (this one was among them). */
export const serversAfter = (server: string, before: string[]): string[] => (before.includes(server) ? before : [server]);

/** Is `offered` newer than `mine`? ("2.10.0" is newer than "2.9.1") */
export function newer(offered: unknown, mine: string): boolean {
  if (typeof offered !== 'string' || !/^\d+(\.\d+){0,3}$/.test(offered)) return false;
  const [a, b] = [offered, mine].map((v) => v.split('.').map(Number));
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return false;
}

/** The version the server hands out, when it is newer than this one. */
export async function newVersion(server: string, mine: string, fetchFn: typeof fetch = fetch): Promise<string | null> {
  try {
    const r = await fetchFn(`${server}/downloads/companion.json`, { cache: 'no-store' });
    const v = r.ok ? ((await r.json()) as { version?: unknown }).version : null;
    return newer(v, mine) ? (v as string) : null;
  } catch {
    return null;
  }
}
