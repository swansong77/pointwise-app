/** Which PointWise this is. The number is backend/package.json's; the commit and the build time are put into the image when it is built. */
import { readFileSync } from 'fs';
import { join } from 'path';

let cached: string | undefined;
export function appVersion(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  if (cached) return cached;
  try {
    cached = String((JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8')) as { version?: string }).version ?? 'unknown');
  } catch {
    cached = 'unknown';
  }
  return cached;
}

const STARTED = new Date();
export const buildInfo = () => ({
  version: appVersion(),
  commit: /^[0-9a-f]{7,40}$/i.test(process.env.PW_COMMIT ?? '') ? process.env.PW_COMMIT!.toLowerCase() : null,
  builtAt: process.env.PW_BUILT_AT && !Number.isNaN(Date.parse(process.env.PW_BUILT_AT)) ? new Date(process.env.PW_BUILT_AT) : null,
  startedAt: STARTED,
});
