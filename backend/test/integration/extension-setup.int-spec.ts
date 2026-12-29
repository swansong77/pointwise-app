import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { api, bearer, createApp, register, uniqueEmail } from './helpers';

/**
 * Connecting a browser with a one-time link, and what a household member's browser may reach: their own cards, points and
 * offers, and nothing of anyone else's, on every endpoint an extension uses (synthetic data).
 */
const V = '/api/v1';
const prisma = new PrismaClient();
let app: INestApplication;
let owner: { token: string; userId: string };
let me: string;
let riley: string;
let myCard: string;
let rileyCard: string;
let unassignedCard: string;

const post = (path: string, body: object = {}, t = owner.token) => api(app).post(`${V}${path}`).set(bearer(t)).send(body);
const get = (path: string, t = owner.token) => api(app).get(`${V}${path}`).set(bearer(t));
const codeOf = (path: string) => path.split('#')[1];
/** each from an address of its own: ten tries a minute is the limit for one */
let ip = 0;
const from = () => ({ 'X-Forwarded-For': `203.0.113.${(ip += 1)}` });
const connect = async (profileId?: string) => {
  const link = (await post('/companion/setup-links', profileId ? { profileId } : {}).expect(201)).body;
  return (await api(app).post(`${V}/companion/setup/claim`).set(from()).send({ code: codeOf(link.path), browser: 'Chrome on Mac' }).expect(200)).body as { token: string; memberId: string | null; for: string | null };
};
const PAGE = 'Hilton: Spend $500, get $100 back, expires 12/31/2099\nUber Eats - 10% back up to $20 - ends 12/31/2099';

beforeAll(async () => {
  app = await createApp();
  owner = await register(app);
  await post('/subscription/checkout', { interval: 'month' }).expect(201);
  me = (await get('/household').expect(200)).body.members.find((m: { isPrimary: boolean }) => m.isPrimary).id;
  riley = (await post('/household/members', { nickname: 'Riley', relationship: 'SPOUSE' }).expect(201)).body.id;
  const gold = (await prisma.creditCard.findUniqueOrThrow({ where: { slug: 'contoso-gold' } })).id;
  const add = async (lastFour: string, profileId?: string) => (await post('/wallet/cards', { cardId: gold, lastFour, approvedAt: '2025-01-05', ...(profileId && { profileId }) }).expect(201)).body.id as string;
  myCard = await add('1111', me);
  rileyCard = await add('2222', riley);
  unassignedCard = await add('3333');
  await prisma.walletCard.update({ where: { id: unassignedCard }, data: { profileId: null } });
  for (const [profileId, name] of [[me, 'Mine Air'], [riley, 'Riley Air']]) await post('/loyalty/accounts', { profileId, customName: name, customKind: 'AIRLINE', balance: 1000 }).expect(201);
});
afterEach(async () => {
  await prisma.personalAccessToken.deleteMany({ where: { userId: owner.userId } });
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe('the setup link', () => {
  const status = async (code: string) => (await api(app).post(`${V}/companion/setup/status`).send({ code }).expect(200)).body;
  const claim = (code: string) => api(app).post(`${V}/companion/setup/claim`).set(from()).send({ code });

  it('connects one browser, once, and says whose it is', async () => {
    const link = (await post('/companion/setup-links', { profileId: riley }).expect(201)).body;
    expect(link.path).toMatch(/^\/extension#[A-Za-z0-9_-]{32}$/);
    const code = codeOf(link.path);
    expect(await prisma.extensionSetup.count({ where: { codeHash: code } })).toBe(0); // only a hash is stored
    expect(await status(code)).toEqual({ state: 'OPEN', for: 'Riley' });
    const both = await Promise.all([claim(code), claim(code)]); // two clicks at once
    expect(both.map((r) => r.status).sort()).toEqual([200, 410]);
    expect(both.find((r) => r.status === 200)!.body).toMatchObject({ memberId: riley, for: 'Riley', token: expect.stringMatching(/^pw_pat_/) });
    expect(await status(code)).toMatchObject({ state: 'USED' });
    const list = (await get('/companion/tokens').expect(200)).body;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: 'Riley · Browser', profile: { nickname: 'Riley' } });
    expect(JSON.stringify(list)).not.toContain('tokenHash');
  });

  it('refuses an expired, replaced, made-up or malformed code, and another household’s member', async () => {
    const first = codeOf((await post('/companion/setup-links', { profileId: riley }).expect(201)).body.path);
    const second = codeOf((await post('/companion/setup-links', { profileId: riley }).expect(201)).body.path);
    await claim(first).expect(404); // a new link replaces the open one
    await prisma.extensionSetup.updateMany({ where: { userId: owner.userId, usedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await status(second)).toMatchObject({ state: 'EXPIRED' });
    await claim(second).expect(410);
    await claim('A'.repeat(32)).expect(404);
    await claim('short').expect(400);
    const other = await register(app);
    await post('/companion/setup-links', { profileId: riley }, other.token).expect(404);
    await api(app).post(`${V}/companion/setup-links`).send({}).expect(401);
  });

  it('a member with their own sign-in connects their own browser only while they may edit', async () => {
    const inv = (await api(app).post(`${V}/household/members/${riley}/invite`).set(bearer(owner.token)).expect(200)).body;
    const member = (await api(app).post(`${V}/auth/accept-invite`).send({ token: inv.url.split('/join/')[1], email: uniqueEmail('m'), password: 'member-pass-12345' }).expect(200)).body.accessToken as string;
    await post('/companion/my-setup-link', {}, member).expect(403);
    await post('/companion/setup-links', {}, member).expect(403); // the owner's route stays closed to them
    await post('/companion/my-setup-link').expect(403); // and theirs to the owner
    await prisma.profile.update({ where: { id: riley }, data: { canEdit: true } });
    const code = codeOf((await post('/companion/my-setup-link', {}, member).expect(201)).body.path);
    const t = (await claim(code).expect(200)).body;
    expect(t.memberId).toBe(riley);
    await get('/card-extension/context', t.token).expect(200);
    await prisma.profile.update({ where: { id: riley }, data: { canEdit: false } });
    await get('/card-extension/context', t.token).expect(401); // stops at once
  });

  it('stays connected while it is used', async () => {
    const t = await connect(riley);
    const soon = new Date(Date.now() + 5 * 86_400_000);
    await prisma.personalAccessToken.updateMany({ where: { userId: owner.userId }, data: { expiresAt: soon, lastUsedAt: null } });
    await get('/card-extension/context', t.token).expect(200);
    expect((await prisma.personalAccessToken.findFirstOrThrow({ where: { userId: owner.userId } })).expiresAt!.getTime()).toBeGreaterThan(Date.now() + 80 * 86_400_000);
  });

  it('connects at most ten browsers, says so plainly, and keeps the link good', async () => {
    const row = { userId: owner.userId, name: 'x', prefix: 'x', scopes: ['companion:recommend'] };
    await prisma.personalAccessToken.createMany({ data: [...Array.from({ length: 10 }, (_, i) => ({ ...row, tokenHash: `full-${i}-${owner.userId}` })), { ...row, tokenHash: `old-${owner.userId}`, expiresAt: new Date(Date.now() - 1000) }] });
    const code = codeOf((await post('/companion/setup-links', {}).expect(201)).body.path);
    expect((await claim(code).expect(400)).body.message).toMatch(/10 browsers are connected already/);
    await prisma.personalAccessToken.deleteMany({ where: { tokenHash: `full-0-${owner.userId}` } });
    await claim(code).expect(200); // the expired one doesn't count
  });

  it('allows ten tries a minute from one address', async () => {
    const same = { 'X-Forwarded-For': '203.0.113.250' };
    const tries = [];
    for (let i = 0; i < 12; i++) tries.push((await api(app).post(`${V}/companion/setup/claim`).set(same).send({ code: 'B'.repeat(32) })).status);
    expect(tries.slice(0, 10).every((x) => x === 404)).toBe(true);
    expect(tries.slice(10)).toEqual([429, 429]);
  });

  it('is gone when the member is removed', async () => {
    const kid = (await post('/household/members', { nickname: 'Kim', relationship: 'OTHER' }).expect(201)).body.id as string;
    const t = await connect(kid);
    await prisma.profile.delete({ where: { id: kid } });
    await get('/card-extension/context', t.token).expect(401);
  });
});

describe('a member’s browser', () => {
  it('is given that member, their cards and their accounts, and nobody else’s', async () => {
    const r = await connect(riley);
    const cards = (await get('/card-extension/context', r.token).expect(200)).body;
    expect(cards.members.map((m: { name: string }) => m.name)).toEqual(['Riley']);
    expect(cards.cards.map((c: { walletCardId: string }) => c.walletCardId)).toEqual([rileyCard]);
    const loyalty = (await get('/loyalty/ingest/context', r.token).expect(200)).body;
    expect(loyalty.members).toHaveLength(1);
    expect(loyalty.accounts.map((a: { name: string }) => a.name)).toEqual(['Riley Air']);
    expect((await get('/sync-status/extension', r.token).expect(200)).body.targets.every((x: { profileId: string | null }) => x.profileId === riley)).toBe(true);
    // the owner's own browser still has everything, and one made for the primary member also gets what is assigned to nobody
    const all = await connect();
    expect((await get('/card-extension/context', all.token).expect(200)).body.cards).toHaveLength(3);
    const mine = await connect(me);
    expect((await get('/card-extension/context', mine.token).expect(200)).body.cards.map((c: { walletCardId: string }) => c.walletCardId).sort()).toEqual([myCard, unassignedCard].sort());
  });

  it('cannot act for another member on any endpoint', async () => {
    const { token: t } = await connect(riley);
    const text = 'Your balance is 5,000 miles. Some more words to make it long enough.';
    await post('/card-extension/benefits/snapshot', { householdMemberId: me, text }, t).expect(403);
    await post('/card-extension/benefits/manual', { householdMemberId: me, walletCardId: myCard, entries: [{ benefitId: myCard, usedCents: 1 }] }, t).expect(403);
    await post('/card-extension/benefits/manual', { householdMemberId: riley, walletCardId: myCard, entries: [{ benefitId: myCard, usedCents: 1 }] }, t).expect(400);
    for (const p of ['statements/preview', 'statements']) await api(app).post(`${V}/card-extension/${p}`).set(bearer(t)).field('householdMemberId', me).attach('file', Buffer.from('Date,Description,Amount\n'), 'a.csv').expect(403);
    await post('/loyalty/ingest/snapshot', { program: 'HH_HONORS', householdMemberId: me, text }, t).expect(403);
    const mineAir = await prisma.loyaltyAccount.findFirstOrThrow({ where: { userId: owner.userId, customName: 'Mine Air' } });
    const res = await post('/loyalty/ingest/snapshot', { program: 'HH_HONORS', accountId: mineAir.id, text }, t);
    expect(res.status).toBe(400);
    expect((await prisma.loyaltyAccount.findUniqueOrThrow({ where: { id: mineAir.id } })).balance).toBe(1000);
    const auto = await prisma.personalAccessToken.findFirstOrThrow({ where: { userId: owner.userId } });
    await prisma.personalAccessToken.update({ where: { id: auto.id }, data: { scopes: { push: 'loyalty:autologin' } } });
    await get(`/loyalty/ingest/credential/${mineAir.id}`, t).expect(404); // even with auto-login on, never another member's sign-in
  });

  it('cannot see, approve or report on another member’s offers', async () => {
    const issuer = await prisma.issuer.findFirstOrThrow({ where: { cards: { some: { slug: 'contoso-gold' } } } });
    const account = (profileId: string | null) => prisma.offerAccount.create({ data: { userId: owner.userId, issuerId: issuer.id, profileId, holderLabel: 'x', connectorKind: 'EXTENSION' } });
    const mine = await account(me);
    const nobodys = await account(null); // assigned to nobody = the primary member's
    const { token: all } = await connect();
    for (const a of [mine, nobodys]) await post('/offer-automation/extension/snapshot', { accountId: a.id, text: PAGE }, all).expect(201);
    const item = (await prisma.offerSnapshotItem.findFirstOrThrow({ where: { accountId: mine.id } }));
    const { token: t } = await connect(riley);
    const X = '/offer-automation/extension';
    for (const a of [mine, nobodys]) {
      for (const p of ['offers', 'queue', 'approved']) await get(`${X}/${p}?accountId=${a.id}`, t).expect(404);
      await post(`${X}/snapshot`, { accountId: a.id, text: PAGE }, t).expect(404);
      await post(`${X}/approve`, { accountId: a.id, itemIds: [item.id] }, t).expect(404);
      for (const p of ['enroll-results', 'results']) await post(`${X}/${p}`, { accountId: a.id, results: [{ externalId: item.externalId, cardKey: item.cardKey, outcome: 'SUCCESS' }] }, t).expect(404);
    }
    await get(`${X}/offers?issuer=${encodeURIComponent(issuer.name)}&householdMemberId=${me}`, t).expect(403);
    // by bank name it finds nothing, not the account that belongs to nobody
    expect((await get(`${X}/offers?issuer=${encodeURIComponent(issuer.name)}`, t).expect(200)).body).toMatchObject({ accountId: null, offers: [] });
    expect((await prisma.offerSnapshotItem.findUniqueOrThrow({ where: { id: item.id } })).status).toBe('AVAILABLE');
    // their own work normally
    const read = (await post(`${X}/snapshot`, { issuer: issuer.name, text: PAGE }, t).expect(201)).body;
    expect((await prisma.offerAccount.findUniqueOrThrow({ where: { id: read.accountId } })).profileId).toBe(riley);
    expect((await get(`${X}/offers?issuer=${encodeURIComponent(issuer.name)}`, t).expect(200)).body.offers).toHaveLength(2);
  });

  it('gets shopping advice about their own cards only, and opens nothing else', async () => {
    const m = await prisma.merchant.findFirstOrThrow({ where: { hosts: { isEmpty: false } } });
    const { token: t } = await connect(riley);
    const r = (await get(`/companion/recommend?host=${m.hosts[0]}`, t).expect(200)).body;
    expect(r.bestCard?.walletCardId).toBe(rileyCard);
    await prisma.personalAccessToken.updateMany({ where: { userId: owner.userId }, data: { scopes: { push: 'mcp:read' } } });
    await api(app).post('/mcp').set(bearer(t)).send({ jsonrpc: '2.0', id: 1, method: 'tools/list' }).expect(401);
    for (const p of ['/wallet/cards', '/loyalty/accounts', '/me', '/admin/version', '/companion/tokens']) await get(p, t).expect(401);
  });
});

describe('the version', () => {
  it('is for administrators only, and names the number and the newest database change', async () => {
    await get('/admin/version').expect(403);
    await prisma.user.update({ where: { id: owner.userId }, data: { role: 'ADMIN' } });
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: owner.userId } })).email;
    const admin = (await api(app).post(`${V}/auth/login`).send({ email, password: 'integration-pass-1' }).expect(200)).body.accessToken as string;
    const v = (await get('/admin/version', admin).expect(200)).body;
    expect(v.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(v.migration >= '20270126000000_extension_setup').toBe(true);
  });
});
