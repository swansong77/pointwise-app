/**
 * Browser actions & unified API bridge for PointWise Companion (Loyalty + Cards + Checkout Advisor).
 */
import {
  fetchFileScript,
  joinFrames,
  pageAddScript,
  pageTextScript as cardsPageTextScript,
  statementLinksScript,
  type AddRequest,
  type AddResult,
  type FetchedFile,
  type LinkCandidate,
  type PageRead,
} from './cards-capture.js';
import {
  buildPayload,
  normalizeServer,
  pageRewardsExtractionScript,
  pageTextScript as loyaltyPageTextScript,
  parseRewardsExtraction,
  postSnapshot,
  tokenLooksValid,
  type CardBalanceCandidate,
  type CaptureFor,
  type ParsedRewardsExtraction,
  type PostResult,
  type ProgramInfo,
  type RawPageExtraction,
  type ReviewFields,
} from './loyalty-capture.js';
import { joinViews, pageGuideScript, type GuideMode, type GuideView } from './guide.js';
import type { CompanionAdvice } from './checkout-advisor.js';
import type { CardsContext, LoyaltyHouseholdContext } from './household.js';
import { originsFor, type RefreshStatus } from './refresh.js';
import { pickServer, serversFrom } from './common/servers.js';
import { MAX_FILE_BYTES, type Caught, type Watch } from './statements.js';

export interface Tab {
  id?: number;
  url?: string;
  windowId?: number;
}

export interface ChromeApi {
  storage: {
    local: { get(k: string[]): Promise<Record<string, unknown>>; set(v: Record<string, unknown>): Promise<void> };
    onChanged: { addListener(f: (changes: Record<string, unknown>) => void): void };
  };
  runtime: {
    sendMessage(m: unknown): Promise<{ started?: boolean; reason?: string } | undefined>;
    getURL(p: string): string;
    getManifest(): { version: string };
  };
  tabs: {
    get(id: number): Promise<Tab>;
    query(q: { active?: boolean; currentWindow?: boolean; lastFocusedWindow?: boolean }): Promise<Tab[]>;
    create(o: { url: string; active?: boolean }): Promise<Tab>;
    update(id: number, o: { url: string }): Promise<Tab>;
    onActivated: { addListener(f: () => void): void };
    onUpdated: { addListener(f: (id: number, info: { url?: string; status?: string }) => void): void };
  };
  scripting: {
    executeScript<T>(o: { target: { tabId: number; allFrames?: boolean }; func: (...a: never[]) => T; args?: unknown[] }): Promise<Array<{ result?: Awaited<T> }>>;
  };
  permissions: {
    request(p: { origins: string[]; permissions?: string[] }): Promise<boolean>;
    contains(p: { origins: string[] }): Promise<boolean>;
  };
  sidePanel?: { open(o: { windowId: number }): Promise<void> };
  windows: { getCurrent(): Promise<{ id?: number }> };
}

export const chromeApi = () => (globalThis as unknown as { chrome: ChromeApi }).chrome;

export interface ActivityEntry {
  memberId: string | null;
  subjectCode: string | null;
  subjectName: string;
  kind: 'advisor' | 'statement' | 'credits' | 'offers' | 'loyalty';
  outcome: string;
  message: string;
  at: string;
}

export interface SiteLink {
  host: string;
  accountId: string;
  label: string;
}

export interface Saved {
  servers: string[];
  token: string;
  loyaltyHousehold: LoyaltyHouseholdContext | null;
  cardsHousehold: CardsContext | null;
  memberId: string | null;
  acked: string[];
  autoImport: Record<string, boolean>;
  checkoutOverlay: boolean;
  activity: ActivityEntry[];
  links: SiteLink[];
  refreshStatus: RefreshStatus[];
  watch: Watch | null;
  caught: Caught | null;
  cardFor: Record<string, string>;
  offerAccountFor: Record<string, string>;
  /** banks whose terms speak against scripts, where the member turned on automatic adding in this browser */
  pressAt: Record<string, boolean>;
}

export async function loadSaved(): Promise<Saved & Record<string, unknown>> {
  const s = await chromeApi().storage.local.get([
    'server',
    'servers',
    'token',
    'household',
    'cardsHousehold',
    'memberId',
    'acked',
    'autoImport',
    'checkoutOverlay',
    'activity',
    'links',
    'refreshStatus',
    'watch',
    'caught',
    'notice',
    'cardFor',
    'offerAccountFor',
    'pressAt',
    'autoCapture',
  ]);
  return {
    ...s,
    servers: serversFrom(s),
    token: typeof s.token === 'string' ? s.token : '',
    loyaltyHousehold: (s.household as LoyaltyHouseholdContext | undefined) ?? null,
    cardsHousehold: (s.cardsHousehold as CardsContext | undefined) ?? null,
    memberId: typeof s.memberId === 'string' ? s.memberId : null,
    acked: Array.isArray(s.acked) ? (s.acked as string[]) : [],
    autoImport: s.autoImport && typeof s.autoImport === 'object' ? (s.autoImport as Record<string, boolean>) : {},
    pressAt: s.pressAt && typeof s.pressAt === 'object' ? (s.pressAt as Record<string, boolean>) : {},
    checkoutOverlay: typeof s.checkoutOverlay === 'boolean' ? s.checkoutOverlay : true,
    activity: Array.isArray(s.activity) ? (s.activity as ActivityEntry[]) : [],
    links: Array.isArray(s.links) ? (s.links as SiteLink[]) : [],
    refreshStatus: Array.isArray(s.refreshStatus) ? (s.refreshStatus as RefreshStatus[]) : [],
    watch: (s.watch as Watch | undefined) ?? null,
    caught: (s.caught as Caught | undefined) ?? null,
    cardFor: s.cardFor && typeof s.cardFor === 'object' ? (s.cardFor as Record<string, string>) : {},
    offerAccountFor: s.offerAccountFor && typeof s.offerAccountFor === 'object' ? (s.offerAccountFor as Record<string, string>) : {},
  };
}

export async function logActivity(e: Omit<ActivityEntry, 'at'>) {
  const s = await chromeApi().storage.local.get(['activity']);
  const list = [{ ...e, at: new Date().toISOString() }, ...((s.activity as ActivityEntry[]) ?? [])].slice(0, 100);
  await chromeApi().storage.local.set({ activity: list });
  return list;
}

export async function activeServer(servers: string[]): Promise<string | null> {
  const s = await pickServer(servers);
  if (s) await chromeApi().storage.local.set({ server: s, activeServer: s });
  return s;
}

export async function askAccess(origins: string[], before: Record<string, unknown> = {}): Promise<boolean | 'error'> {
  if (Object.keys(before).length) void chromeApi().storage.local.set(before);
  try {
    if (await chromeApi().permissions.contains({ origins })) return true;
    return await chromeApi().permissions.request({ origins });
  } catch {
    return 'error';
  }
}

export const serverOrigins = (servers: string[]) => servers.map((s) => `${normalizeServer(s)}/*`);
export const bankOrigins = (domains: string[]) => domains.flatMap((d) => [`https://${d}/*`, `https://*.${d}/*`]);
export const loyaltyCaptureOrigins = (server: string, program: ProgramInfo) => [`${server}/*`, ...originsFor([program])];

export async function currentTab(): Promise<Tab | undefined> {
  const [tab] = await chromeApi().tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

/** A tab as it is now; undefined when it was closed. */
export const currentTabById = (id: number): Promise<Tab | undefined> => chromeApi().tabs.get(id).catch(() => undefined);

/** Cross-browser helper: Chrome/Edge sidePanel, Firefox browser.sidebarAction, or Safari tab fallback. */
export async function openCompanionPanel(): Promise<boolean> {
  const browserApi = (globalThis as unknown as { browser?: { sidebarAction?: { open?: () => Promise<void> } } }).browser;
  try {
    const w = await chromeApi().windows.getCurrent();
    const sp = chromeApi().sidePanel;
    if (sp && w.id !== undefined) {
      await sp.open({ windowId: w.id });
      return true;
    }
  } catch {
    // fall through
  }
  try {
    if (browserApi?.sidebarAction?.open) {
      await browserApi.sidebarAction.open();
      return true;
    }
  } catch {
    // fall through
  }
  try {
    await chromeApi().tabs.create({ url: chromeApi().runtime.getURL('panel.html'), active: true });
    return true;
  } catch {
    return false;
  }
}

export async function readLoyaltyPage(tabId: number): Promise<string> {
  const [res] = await chromeApi().scripting.executeScript({ target: { tabId }, func: loyaltyPageTextScript });
  return res?.result ?? '';
}

function mergeFrameExtractions(frames: Array<{ result?: RawPageExtraction }>): RawPageExtraction {
  const texts: string[] = [];
  const switcherLabels: string[] = [];
  const tileSnippets: string[] = [];
  const switcherAccountIds: Record<string, string> = {};
  const holderNames: string[] = [];
  let selectedSwitcherLabel: string | null = null;
  for (const f of frames) {
    const r = f.result;
    if (!r) continue;
    if (r.text) texts.push(r.text);
    if (r.switcherLabels?.length) switcherLabels.push(...r.switcherLabels);
    if (r.tileSnippets?.length) tileSnippets.push(...r.tileSnippets);
    if (r.switcherAccountIds) Object.assign(switcherAccountIds, r.switcherAccountIds);
    if (r.holderNames?.length) holderNames.push(...r.holderNames);
    if (r.selectedSwitcherLabel && !selectedSwitcherLabel) selectedSwitcherLabel = r.selectedSwitcherLabel;
  }
  return {
    text: texts.join('\n'),
    switcherLabels,
    ...(Object.keys(switcherAccountIds).length ? { switcherAccountIds } : {}),
    tileSnippets,
    selectedSwitcherLabel,
    ...(holderNames.length ? { holderNames } : {}),
  };
}

export async function readLoyaltyExtraction(tabId: number): Promise<ParsedRewardsExtraction> {
  const runOnce = async () => {
    const frames = await chromeApi().scripting.executeScript({ target: { tabId, allFrames: true }, func: pageRewardsExtractionScript });
    return parseRewardsExtraction(mergeFrameExtractions(frames));
  };
  const first = await runOnce();
  if (first.cards.length > 0 || first.reportedTotal !== undefined) return first;
  // Give React/Angular reward widgets one brief paint/hydration window when nothing was parsed on initial pass
  await new Promise((r) => setTimeout(r, 350));
  return runOnce();
}

export async function sendLoyaltyCapture(c: {
  server: string;
  token: string;
  program: ProgramInfo;
  text: string;
  member: CaptureFor | null;
  fields?: ReviewFields;
  cards?: CardBalanceCandidate[];
  reportedTotal?: number;
  captureSessionId?: string;
  confirmOverride?: boolean;
}): Promise<PostResult> {
  if (!tokenLooksValid(c.token)) return { ok: false, message: 'Paste your Companion token (starts with pw_pat_) in Settings.' };
  const payload = await buildPayload(c.program, c.text, new Date(), c.member);
  if ('error' in payload) return { ok: false, message: payload.error };
  if (c.fields) payload.fields = c.fields;
  if (c.cards?.length) payload.cards = c.cards;
  if (c.reportedTotal !== undefined) payload.reportedTotal = c.reportedTotal;
  if (c.captureSessionId) payload.captureSessionId = c.captureSessionId;
  if (c.confirmOverride) payload.confirmOverride = true;
  const sent = await postSnapshot(c.server, c.token, payload);
  await logActivity({
    memberId: c.member?.householdMemberId ?? null,
    subjectCode: c.program.code,
    subjectName: c.program.name,
    kind: 'loyalty',
    outcome: sent.ok ? 'SAVED' : 'FAILED',
    message: sent.message,
  });
  return sent;
}

export async function readBankPage(tabId: number, domains: string[]): Promise<ReturnType<typeof joinFrames>> {
  const res = await chromeApi().scripting.executeScript({ target: { tabId, allFrames: true }, func: cardsPageTextScript });
  return joinFrames(res.map((r) => r.result as PageRead | undefined), domains);
}

export async function statementLinks(tabId: number): Promise<LinkCandidate[]> {
  const [res] = await chromeApi().scripting.executeScript({ target: { tabId }, func: statementLinksScript });
  return res?.result ?? [];
}

export async function fetchInTab(tabId: number, url: string): Promise<FetchedFile> {
  const [res] = await chromeApi().scripting.executeScript({ target: { tabId }, func: fetchFileScript as never, args: [url, MAX_FILE_BYTES] });
  return (res?.result as FetchedFile | undefined) ?? { ok: false, message: 'The page did not answer.' };
}

export async function pressAdd(tabId: number, requests: AddRequest[]): Promise<AddResult[]> {
  const frames = await chromeApi().scripting.executeScript({ target: { tabId, allFrames: true }, func: pageAddScript as never, args: [requests] });
  const lists = frames.map((f) => f.result as AddResult[] | undefined).filter((x): x is AddResult[] => Array.isArray(x) && x.length > 0);
  if (!lists.length) return [];
  const rank = (r: AddResult) => (r.outcome === 'SUCCESS' ? 3 : r.outcome === 'ALREADY_ADDED' ? 2 : r.message && !r.message.includes('not found') ? 1 : 0);
  return requests.map((req, idx) => {
    let best: AddResult = { externalId: req.externalId, cardKey: req.cardKey, outcome: 'FAILURE', message: 'The offer was not found on this page. Open the full offers list, or scroll until it shows, and try again.' };
    for (const list of lists) {
      const cand = list[idx];
      if (cand && rank(cand) > rank(best)) best = cand;
    }
    return best;
  });
}

/** `careful` banks: after this many offers in a row that did not work, the page may be asking for something. */
export const GIVE_UP = 5;

/**
 * Presses the Add buttons one after the other, then looks again: an offer counts as added only when its Add button is gone
 * or says so. A slow page gets a second look. After Stop, only the offers already tried are returned. Stops, and says so for the rest, when the tab left the bank's page.
 * `careful` (Chase, Capital One, only when the member turned it on): checks each offer before the next one, comes back to the list
 * when the bank opened the offer's own page, and gives up after GIVE_UP misses in a row.
 */
export async function addOffers(tabId: number, requests: AddRequest[], onBank: (url: string | undefined) => boolean, progress: (done: number) => void, stopped: () => boolean = () => false, waitMs = 1200, careful = false): Promise<AddResult[]> {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const here = async () => {
    try {
      return onBank((await chromeApi().tabs.get(tabId)).url);
    } catch {
      return false; // the tab was closed
    }
  };
  const fail = (r: AddRequest, message: string): AddResult => ({ externalId: r.externalId, cardKey: r.cardKey, outcome: 'FAILURE', message });
  const LEFT = 'The bank page was closed or left before this one.';
  const out: AddResult[] = [];
  let left = false;
  let returned = false;
  let missed = 0;
  const urlNow = async () => {
    try {
      return (await chromeApi().tabs.get(tabId)).url;
    } catch {
      return undefined;
    }
  };
  const list = await urlNow();
  /** what the page says about pressed offers now; presses nothing */
  const look = async (rs: AddRequest[]): Promise<AddResult[] | null> => {
    const frames = await chromeApi().scripting.executeScript({ target: { tabId, allFrames: true }, func: pageAddScript as never, args: [rs, true] }).catch(() => null);
    return frames && frames.flatMap((f) => (f.result as AddResult[] | undefined) ?? []);
  };
  /** Chase may open the offer's own page after a press. False: it could not come back to the list. */
  const backToList = async (r: AddRequest): Promise<boolean> => {
    const now = await urlNow();
    if (now === list) return true;
    if (!onBank(now)) return false;
    await pressAdd(tabId, [r]).catch(() => null); // that page may have the Add button; an added offer isn't pressed again
    await wait(waitMs);
    await chromeApi().scripting.executeScript({ target: { tabId }, func: (() => history.back()) as never }).catch(() => null);
    for (let i = 0; i < 12 && (await urlNow()) !== list; i++) await wait(waitMs / 3);
    await wait(waitMs);
    returned = true;
    return (await urlNow()) === list;
  };
  const UNCHECKED = 'PointWise could not check this one. Read the offers again.';
  for (const r of requests) {
    if (stopped() || (careful && missed >= GIVE_UP)) break;
    left ||= !(await here());
    if (left) {
      out.push(fail(r, LEFT));
      continue;
    }
    const press = () => pressAdd(tabId, [r]).then((x) => x[0], () => undefined);
    let res = await press();
    // the list may still be drawing itself after coming back
    for (let i = 0; i < 3 && returned && res?.outcome === 'FAILURE' && !res.opensStore && /not found/.test(res.message ?? ''); i++) {
      await wait(waitMs);
      res = await press();
    }
    if (res?.outcome === 'SUCCESS') {
      await wait(waitMs);
      if (careful) {
        if (!(await backToList(r))) res = fail(r, UNCHECKED);
        else {
          for (const ms of [0, waitMs * 2]) {
            await wait(ms);
            const looked: AddResult[] = (await look([{ ...r, byTerms: res.byTerms }])) ?? [fail(r, UNCHECKED)];
            const no = looked.find((x) => x.outcome === 'FAILURE');
            if (!no) {
              if (ms) res = { ...res, outcome: 'SUCCESS', message: undefined };
              break;
            }
            if (ms) res = no;
          }
        }
      }
    }
    res ??= fail(r, 'The page could not be read. Reload it and try again.');
    out.push(res);
    missed = res.outcome === 'FAILURE' && !res.opensStore ? missed + 1 : 0;
    progress(out.length);
    if (careful && res.message === UNCHECKED) break;
  }
  let open = requests.slice(0, out.length).map((r, i) => ({ ...r, byTerms: out[i].byTerms })).filter((_, i) => out[i].outcome === 'SUCCESS');
  const key = (x: { externalId: string; cardKey: string }) => `${x.cardKey}|${x.externalId}`;
  let refused = new Map<string, AddResult>();
  for (const ms of [waitMs, waitMs * 3]) {
    if (!open.length) break;
    await wait(ms);
    if (!(await here())) {
      refused = new Map(open.map((r) => [key(r), fail(r, 'The bank page was left before PointWise could check this one. Read the offers again.')]));
      break;
    }
    const looked = await look(open);
    if (!looked) {
      refused = new Map(open.map((r) => [key(r), fail(r, 'PointWise could not check this one. Read the offers again.')]));
      break;
    }
    refused = new Map(looked.filter((x) => x.outcome === 'FAILURE').map((x) => [key(x), x]));
    open = open.filter((r) => refused.has(key(r)));
  }
  return out.map((x) => refused.get(key(x)) ?? x).map(({ byTerms: _, ...x }) => x);
}

/** Shows, looks at or unmarks one offer on the bank's page. Presses nothing. */
export async function guideOffer(tabId: number, r: AddRequest | null, mode: GuideMode): Promise<GuideView | null> {
  const frames = await chromeApi().scripting.executeScript({ target: { tabId, allFrames: true }, func: pageGuideScript as never, args: [r, mode] }).catch(() => null);
  return frames && joinViews(frames.map((f) => f.result as GuideView | null));
}

export type ApiResult<T> = { ok: true; body: T } | { ok: false; status: number; message: string };

async function answer<T>(r: Response): Promise<ApiResult<T>> {
  const body = (await r.json().catch(() => ({}))) as T & { message?: string | string[] };
  if (r.status === 401) return { ok: false, status: 401, message: 'PointWise no longer knows this browser. Ask the household owner for a new setup link (Settings, Connections).' };
  if (!r.ok) return { ok: false, status: r.status, message: (Array.isArray(body.message) ? body.message.join('; ') : body.message) ?? `PointWise answered ${r.status}.` };
  return { ok: true, body };
}

export async function getJson<T>(server: string, token: string, path: string): Promise<ApiResult<T>> {
  if (!tokenLooksValid(token)) return { ok: false, status: 0, message: 'Paste your Companion token (starts with pw_pat_) in Settings.' };
  try {
    return await answer<T>(await fetch(`${server}/api/v1/${path}`, { method: 'GET', headers: { authorization: `Bearer ${token}` } }));
  } catch {
    return { ok: false, status: 0, message: 'Could not reach your PointWise server.' };
  }
}

export async function postJson<T>(server: string, token: string, path: string, payload: unknown): Promise<ApiResult<T>> {
  if (!tokenLooksValid(token)) return { ok: false, status: 0, message: 'Paste your Companion token (starts with pw_pat_) in Settings.' };
  try {
    return await answer<T>(await fetch(`${server}/api/v1/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(payload) }));
  } catch {
    return { ok: false, status: 0, message: 'Could not reach your PointWise server.' };
  }
}

export async function postFile<T>(server: string, token: string, path: string, fields: Record<string, string | undefined>, file: { bytes: Uint8Array; name: string; mime: string }): Promise<ApiResult<T>> {
  if (!tokenLooksValid(token)) return { ok: false, status: 0, message: 'Paste your Companion token (starts with pw_pat_) in Settings.' };
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v !== undefined) form.append(k, v);
  form.append('file', new Blob([file.bytes as BlobPart], { type: file.mime || 'application/octet-stream' }), file.name);
  try {
    return await answer<T>(await fetch(`${server}/api/v1/${path}`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form }));
  } catch {
    return { ok: false, status: 0, message: 'Could not reach your PointWise server.' };
  }
}

export async function fetchCompanionAdvice(server: string, token: string, host: string, amountCents = 10_000): Promise<ApiResult<CompanionAdvice>> {
  return getJson<CompanionAdvice>(server, token, `companion/recommend?host=${encodeURIComponent(host)}&amountCents=${Math.round(amountCents)}`);
}
