/**
 * Who runs this PointWise. PointWise is software people host themselves, so the person or company running a server is responsible for
 * the data on it: their name and address come from the server's settings (docs/environment-variables.md), never from the code.
 * Server side only: read at request time, so a change needs a restart and not a rebuild.
 */
export const DEFAULT_SOURCE_URL = 'https://github.com/swansong77/pointwise-app';

export interface SiteInfo {
  operator: string | null;
  supportEmail: string | null;
  /** where users can get this version's source code (the AGPL asks a hosted service to offer it) */
  sourceUrl: string;
}

export function siteInfo(env: Record<string, string | undefined> = process.env): SiteInfo {
  const operator = env.OPERATOR_NAME?.trim().slice(0, 120) || null;
  const email = env.SUPPORT_EMAIL?.trim() ?? '';
  let sourceUrl = DEFAULT_SOURCE_URL;
  try {
    const u = new URL(env.SOURCE_URL?.trim() || DEFAULT_SOURCE_URL);
    if (u.protocol === 'https:' && !u.username && !u.password) sourceUrl = u.toString().replace(/\/$/, '');
  } catch {
    // not an address: keep the default
  }
  return { operator, supportEmail: /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email) ? email : null, sourceUrl };
}
