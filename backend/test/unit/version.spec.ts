import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '../../..');
const versionOf = (p: string) => (JSON.parse(readFileSync(join(root, p), 'utf8')) as { version: string }).version;
const load = async (env: Record<string, string>) => {
  jest.resetModules();
  for (const k of ['APP_VERSION', 'PW_COMMIT', 'PW_BUILT_AT']) delete process.env[k];
  Object.assign(process.env, env);
  return import('../../src/common/version');
};

describe('which PointWise this is', () => {
  afterAll(() => ['PW_COMMIT', 'PW_BUILT_AT'].forEach((k) => delete process.env[k]));

  it('has one number in the API, the web app and the changelog', async () => {
    const v = versionOf('backend/package.json');
    expect(versionOf('frontend/package.json')).toBe(v);
    expect((await load({})).appVersion()).toBe(v);
    expect(readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
      .split('\n').some((l) => l.startsWith(`## ${v} (`))).toBe(true);
  });
  it('says what is known about the build, and nothing made up', async () => {
    expect((await load({ PW_COMMIT: 'ABCDEF1234', PW_BUILT_AT: '2026-12-29T16:00:00Z' })).buildInfo()).toMatchObject({ commit: 'abcdef1234', builtAt: new Date('2026-12-29T16:00:00Z') });
    expect((await load({ PW_COMMIT: 'not a commit', PW_BUILT_AT: 'yesterday' })).buildInfo()).toMatchObject({ commit: null, builtAt: null });
  });
});
