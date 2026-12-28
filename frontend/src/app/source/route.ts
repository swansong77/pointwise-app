import { siteInfo } from '@/lib/site';

export const dynamic = 'force-dynamic';

/** The source code of the version this server runs (SOURCE_URL). */
export function GET() {
  return new Response(null, { status: 302, headers: { Location: siteInfo().sourceUrl } });
}
