/**
 * Answers a browser extension that looks for PointWise on the home network, and nobody else: a web page that asks gets the
 * same 404 as for any address that doesn't exist, so no website can find out what runs in someone's home. The answer is the
 * address to use, nothing about the household.
 */
const EXTENSION = /^(?:chrome|moz|safari-web)-extension:\/\/[\w-]+$/;

export function discoverAnswer(origin: string | null, siteUrl: string | undefined): Response {
  if (!origin || !EXTENSION.test(origin)) return new Response('Not found', { status: 404, headers: { Vary: 'Origin' } });
  let address: string | null = null;
  try {
    address = new URL(siteUrl ?? '').origin;
  } catch {
    // not set: the extension uses the address it found
  }
  return Response.json({ app: 'pointwise', address }, { headers: { 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store', Vary: 'Origin' } });
}
