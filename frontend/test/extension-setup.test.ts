import { describe, expect, it, vi } from 'vitest';
import { browserKind, codeFrom, companionFile } from '@/lib/extension-setup';
import { browserName, claimSetup, newer, newVersion, serversAfter, setupLink } from '../../extension-companion/src/setup';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const CODE = 'aB3-_'.repeat(6) + 'xy';
const answer = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('the setup page', () => {
  it('knows which browsers can install the extension', () => {
    expect(browserKind(CHROME)).toBe('chrome');
    expect(browserKind(`${CHROME} Edg/141.0`)).toBe('edge');
    expect(browserKind(`${CHROME} OPR/120.0`)).toBe('other');
    expect(browserKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/19.0 Safari/605.1.15')).toBe('other');
    expect(browserKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/19.0 Safari/605.1.15', 5)).toBe('phone'); // an iPad says it is a Mac
    expect(browserKind('Mozilla/5.0 (Linux; Android 15) Chrome/141.0 Mobile Safari/537.36')).toBe('phone');
  });
  it('reads the code only when it is one', () => {
    expect(codeFrom(`#${CODE}`)).toBe(CODE);
    for (const bad of ['', '#', '#short', `#${CODE}x`, `#${CODE.slice(1)}<`]) expect(codeFrom(bad)).toBeNull();
  });
  it('says when the server has no file to offer', async () => {
    expect(await companionFile(answer(200, { version: '2.2.0' }))).toEqual({ version: '2.2.0' });
    expect(await companionFile(answer(404, {}))).toBeNull();
    expect(await companionFile(answer(200, { nope: 1 }))).toBeNull();
  });
});

describe('connecting the extension', () => {
  it('takes only a setup link of an acceptable address', () => {
    expect(setupLink(`https://home.example.ts.net/extension#${CODE}`)).toEqual({ server: 'https://home.example.ts.net', code: CODE });
    expect(setupLink(`http://192.168.1.5:3000/extension/#${CODE}`)?.server).toBe('http://192.168.1.5:3000');
    // plain http outside the home network, another page, no code, other schemes
    for (const bad of [`http://example.com/extension#${CODE}`, `https://example.com/extensions#${CODE}`, `https://example.com/x/extension#${CODE}`, 'https://example.com/extension', `https://example.com/extension?${CODE}`, 'chrome://extensions', undefined]) expect(setupLink(bad)).toBeNull();
  });
  it('names the browser plainly', () => {
    expect(browserName(CHROME)).toBe('Chrome on Windows');
    expect(browserName(`${CHROME} Edg/141.0`)).toBe('Edge on Windows');
  });
  it('exchanges the code, and passes on why it did not work', async () => {
    const link = { server: 'https://a.example', code: CODE };
    expect(await claimSetup(link, 'Chrome', answer(200, { token: 'pw_pat_x', memberId: 'm', for: 'Riley' }))).toEqual({ ok: true, token: 'pw_pat_x', memberId: 'm', for: 'Riley' });
    expect(await claimSetup(link, 'Chrome', answer(410, { message: 'This link was used already.' }))).toEqual({ ok: false, message: 'This link was used already.' });
    expect((await claimSetup(link, 'Chrome', vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch)).ok).toBe(false);
  });
  it('keeps other addresses only when they are the same household’s', () => {
    expect(serversAfter('https://a', ['http://lan', 'https://a'])).toEqual(['http://lan', 'https://a']);
    expect(serversAfter('https://a', ['https://other'])).toEqual(['https://a']);
  });
  it('compares versions as numbers', async () => {
    expect([newer('2.10.0', '2.9.1'), newer('2.2.0', '2.2.0'), newer('2.1.9', '2.2'), newer('3', '2.9'), newer('<b>', '1'), newer(undefined, '1')]).toEqual([true, false, false, true, false, false]);
    expect(await newVersion('https://a', '2.2.0', answer(200, { version: '2.3.0' }))).toBe('2.3.0');
    expect(await newVersion('https://a', '2.2.0', answer(500, {}))).toBeNull();
  });
});
