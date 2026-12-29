import { discoverAnswer } from '@/lib/discover';

export const dynamic = 'force-dynamic';

/** "Is there a PointWise here, and under which address?" for the browser extension's search of the home network (lib/discover.ts). POST, because browsers name the asker (Origin) on every POST, but not on a GET from an extension that may already open this server. */
export function POST(req: Request) {
  return discoverAnswer(req.headers.get('origin'), process.env.NEXTAUTH_URL);
}
