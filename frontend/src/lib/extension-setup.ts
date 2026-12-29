/** Installing PointWise Companion from a link: which browser this is, and the words for its steps. Pure. */
export type BrowserKind = 'chrome' | 'edge' | 'phone' | 'other';
export type LinkState = 'OPEN' | 'USED' | 'EXPIRED' | 'UNKNOWN';

export function browserKind(ua: string, touchPoints = 0): BrowserKind {
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'phone';
  if (/Edg\//.test(ua)) return 'edge';
  if (/OPR\/|Vivaldi|Firefox\//.test(ua) || !/Chrome\//.test(ua)) return 'other';
  return 'chrome';
}

export const EXTENSIONS_PAGE = { chrome: 'chrome://extensions', edge: 'edge://extensions' } as const;
export const DEV_MODE_AT = { chrome: 'at the top right', edge: 'on the left side' } as const;

/** The one-time code in the page's address, after the #. It never leaves the browser until the person connects. */
export const codeFrom = (hash: string): string | null => (/^#[A-Za-z0-9_-]{32}$/.test(hash) ? hash.slice(1) : null);

export interface Companion {
  version: string;
}
/** The file this server hands out; null when it was built without one. */
export async function companionFile(fetchFn: typeof fetch = fetch): Promise<Companion | null> {
  try {
    const r = await fetchFn('/downloads/companion.json', { cache: 'no-store' });
    const b = r.ok ? ((await r.json()) as Partial<Companion>) : null;
    return b && typeof b.version === 'string' ? { version: b.version } : null;
  } catch {
    return null;
  }
}
