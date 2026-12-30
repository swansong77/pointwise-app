/**
 * PointWise Companion Side Panel:
 * Single unified interface for Checkout Advisor, Cards/Offers/Statements, Loyalty Sync & Refresh, Activity, and Settings.
 */
import {
  activeServer,
  addOffers,
  askAccess,
  bankOrigins,
  chromeApi,
  currentTab,
  currentTabById,
  fetchCompanionAdvice,
  getJson,
  GIVE_UP,
  guideOffer,
  loadSaved,
  logActivity,
  loyaltyCaptureOrigins,
  postJson,
  readBankPage,
  readLoyaltyExtraction,
  readLoyaltyPage,
  sendLoyaltyCapture,
  serverOrigins,
  type ActivityEntry,
  type Saved,
  type Tab,
} from './actions.js';
import { autoFill, fillLoginForm } from './autologin.js';
import { checkPage, esc, tokenLooksValid, trimText, type AddRequest, type AddResult, type IssuerInfo } from './cards-capture.js';
import { buildOverlaySpec, formatCents, injectCheckoutOverlayScript } from './checkout-advisor.js';
import { cleanServers } from './common/servers.js';
import {
  accountNote,
  cardsOf,
  defaultMember,
  fetchCardsContext,
  fetchLoyaltyHousehold,
  memberFields,
  memberLabel,
  type HouseholdMember,
} from './household.js';
import { ISSUERS } from './issuers.generated.js';
import { analyzeRewardsExtraction, maskedRewardLines, checkCapture } from './loyalty-capture.js';
import { MERCHANTS } from './merchants.generated.js';
import { newVersion, setupLink } from './setup.js';
import { PROGRAMS } from './programs.generated.js';
import { addSummary, ago, counted, detectSiteContext, forCard, groupOffers, isRecommended, maskedOfferLines, offerBanks, offersRead, offerTerms, pressNote, type OpenOffer } from './view-model.js';

type View = 'site' | 'cards' | 'loyalty' | 'activity' | 'settings';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const say = (text: string, kind: 'ok' | 'error' | 'info' = 'info') => {
  const el = $('status');
  el.textContent = text;
  el.className = kind;
};

let savedState: Saved | null = null;
let server: string | null = null;
let member: HouseholdMember | null = null;
let tab: Tab | undefined;
let view: View = 'site';
let cardFilter = '';
let loyaltyFilter = '';
/** ticked offers, kept when the panel redraws */
const ticked = new Set<string>();
/** offers are being added right now: the panel must not redraw or start a second run */
let adding = false;
/** offers whose button only opens the store (Capital One): nothing to add, so they are not ticked again */
const opensStore = new Set<string>();
/** the bank whose page was read without saying which card it is for: choosing the card reads it again */
let cardAsked: string | null = null;
/** the member pressed Stop */
let stopping = false;
/** offers per round: each round is approved, added, checked and recorded before the next, so a long run loses nothing */
const ROUND = 50;

function setView(next: View) {
  view = next;
  (['site', 'cards', 'loyalty', 'activity', 'settings'] as View[]).forEach((v) => {
    $(`tab-${v}`).setAttribute('aria-selected', String(v === next));
    $(`view-${v}`).hidden = v !== next;
  });
  void render();
}

function renderMembers() {
  const members = savedState?.cardsHousehold?.members ?? savedState?.loyaltyHousehold?.members ?? [];
  const sel = $<HTMLSelectElement>('member');
  sel.innerHTML = members.length
    ? members.map((m) => `<option value="${esc(m.id)}"${m.id === member?.id ? ' selected' : ''}>${esc(memberLabel(m))}</option>`).join('')
    : '<option value="">Not connected</option>';
  sel.disabled = !members.length;
}

/** The page that finds servers on the home network, takes an address, and connects. */
const openConnect = (find: boolean) => void chromeApi().tabs.create({ url: `${chromeApi().runtime.getURL('connect.html')}${find ? '?find' : ''}`, active: true });

/** A newer version on the household's own server: one line with a link to the page that explains it. */
async function offerUpdate(from: string) {
  const v = await newVersion(from, chromeApi().runtime.getManifest().version);
  const box = $('update');
  box.hidden = !v;
  if (v) box.innerHTML = `Version ${esc(v)} is ready. <a href="${esc(`${from}/extension`)}" target="_blank" rel="noopener noreferrer">Update</a>`;
}

async function connect(loud: boolean) {
  if (!savedState) return;
  $('conn').className = 'conn';
  server = await activeServer(savedState.servers);
  if (!server) {
    $('conn').className = 'conn err';
    if (loud) say('None of your PointWise server addresses responded.', 'error');
    return;
  }
  $('conn').className = 'conn ok';
  const now = new Date();
  const [lCtx, cCtx] = await Promise.all([
    fetchLoyaltyHousehold(server, savedState.token, now),
    fetchCardsContext(server, savedState.token, now),
  ]);
  if ('members' in lCtx) {
    savedState.loyaltyHousehold = lCtx;
    await chromeApi().storage.local.set({ household: lCtx });
  }
  if ('members' in cCtx) {
    savedState.cardsHousehold = cCtx;
    await chromeApi().storage.local.set({ cardsHousehold: cCtx });
  }
  member = defaultMember(savedState.cardsHousehold ?? savedState.loyaltyHousehold, member?.id ?? savedState.memberId);
  if (member) await chromeApi().storage.local.set({ memberId: member.id });
  renderMembers();
  void offerUpdate(server);
  await render();
  if (loud) say(`Connected to ${server}.`, 'ok');
}

async function renderSiteView() {
  const root = $('view-site');
  if (setupLink((await currentTab())?.url)) savedState ??= await loadSaved();
  else if (!savedState || !savedState.servers.length || !tokenLooksValid(savedState.token)) {
    root.innerHTML = `<div class="card"><p><strong>Welcome to PointWise Companion</strong></p><p class="muted">Not connected yet. Open the setup link you were sent, or find your PointWise here.</p><button id="go-find" type="button" class="primary">Find My PointWise</button></div>`;
    root.querySelector('#go-find')?.addEventListener('click', () => openConnect(true));
    return;
  }

  tab = await currentTab();
  if (setupLink(tab?.url)) {
    root.innerHTML = '<div class="card"><p><strong>Connect this browser</strong></p><p class="muted">A PointWise setup page is open.</p><button id="go-connect" type="button" class="primary">Connect</button></div>';
    root.querySelector('#go-connect')?.addEventListener('click', () => void chromeApi().tabs.create({ url: chromeApi().runtime.getURL('connect.html'), active: true }));
    return;
  }
  const ctx = detectSiteContext(tab?.url, ISSUERS, PROGRAMS, MERCHANTS, savedState.links);

  if (ctx.kind === 'merchant') {
    root.innerHTML = `<div class="card"><div class="title">${esc(ctx.merchant.name)} <span class="badge">${esc(ctx.merchant.category)}</span></div><p class="muted">Loading stack advisor…</p></div>`;
    const sUrl = server ?? (await activeServer(savedState.servers));
    if (!sUrl) {
      root.innerHTML = `<div class="card"><p class="muted">PointWise server unreachable.</p></div>`;
      return;
    }
    const r = await fetchCompanionAdvice(sUrl, savedState.token, ctx.host, 10_000);
    if (!r.ok || !r.body.matched) {
      root.innerHTML = `<div class="card"><div class="title">${esc(ctx.merchant.name)}</div><p class="muted">${esc(r.ok ? 'No recommendations found.' : r.message)}</p></div>`;
      return;
    }
    const a = r.body;
    const portalHref = a.bestPortal?.portalClickPath ? `${sUrl}${a.bestPortal.portalClickPath}` : '';
    const planHref = a.plannerPath ? `${sUrl}${a.plannerPath}` : `${sUrl}/offers/plan`;
    root.innerHTML = `
      <div class="card">
        <div class="title">${esc(a.merchant?.name ?? ctx.merchant.name)} <span class="badge ok">${esc(formatCents(a.expectedStackCents))} stack</span></div>
        <div class="stack" style="margin-top:8px;display:grid;gap:8px;font-size:13px;">
          <div><strong>Best Card:</strong> ${esc(a.bestCard?.cardName ?? 'None')} ${a.bestCard?.rateLabel ? `(${esc(a.bestCard.rateLabel)})` : ''}<div class="muted small">${esc(a.bestCard?.reason ?? '')}</div></div>
          <div><strong>Active Offers (${a.activeOffers?.length ?? 0}):</strong> ${a.activeOffers?.length ? a.activeOffers.map((o) => `<div>${esc(o.title)} · ${esc(o.cardName)}</div>`).join('') : '<span class="muted">None active</span>'}</div>
          <div><strong>Best Portal:</strong> ${a.bestPortal ? `${esc(a.bestPortal.name)} — ${esc(a.bestPortal.label)}${a.bestPortal.boostShareBps ? ` (+${(a.bestPortal.boostShareBps / 100).toFixed(0)}% Boost)` : ''}` : '<span class="muted">None</span>'}</div>
        </div>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
          <button id="inject-pill" type="button" class="secondary">Show Checkout Pill</button>
          ${portalHref ? `<a class="button secondary" href="${esc(portalHref)}" target="_blank" rel="noopener noreferrer">Activate Portal</a>` : ''}
          <a class="button primary" href="${esc(planHref)}" target="_blank" rel="noopener noreferrer">Compare Purchases</a>
        </div>
      </div>
    `;
    root.querySelector('#inject-pill')?.addEventListener('click', () => {
      void (async () => {
        if (!tab?.id || !tab.url) return;
        const ok = await askAccess([`${new URL(tab.url).origin}/*`]);
        if (ok !== true) return say('Allow site access to inject the Checkout Pill.', 'info');
        const spec = buildOverlaySpec(a, sUrl);
        if (spec) {
          await chromeApi().scripting.executeScript({ target: { tabId: tab.id }, func: injectCheckoutOverlayScript, args: [spec] });
          await logActivity({ memberId: member?.id ?? null, subjectCode: ctx.merchant.slug, subjectName: ctx.merchant.name, kind: 'advisor', outcome: 'SHOWN', message: `${formatCents(a.expectedStackCents)} stack (${a.bestCard?.cardName ?? 'card'})` });
          say('Checkout Pill displayed.', 'ok');
        }
      })();
    });
    return;
  }

  if (ctx.kind === 'issuer') {
    const mine = cardsOf(savedState.cardsHousehold, member, ctx.issuer.code);
    const chosenKey = `${member?.id ?? '-'}:${ctx.issuer.code}`;
    const chosenCardId = savedState.cardFor[chosenKey] ?? (mine.length === 1 ? mine[0].walletCardId : '');
    const linkedProg = ctx.program;
    const progAcct = linkedProg ? savedState.loyaltyHousehold?.accounts.find((a) => a.memberId === member?.id && a.programCode === linkedProg.code) : undefined;
    const loyaltyCard = linkedProg
      ? `
      <div class="card">
        <div class="title">${esc(linkedProg.name)} <span class="badge">Rewards</span></div>
        <p class="muted small">${esc(accountNote(savedState.loyaltyHousehold, member, linkedProg))}</p>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
          <button id="cap-loyalty" type="button" class="primary">Capture Balance &amp; Cards</button>
          <button id="cap-override" type="button" class="secondary" hidden>Apply Live Reading</button>
          ${progAcct?.autoLogin && progAcct.accountId ? `<button id="fill-login" type="button" class="secondary">Fill Sign-In</button>` : ''}
        </div>
        <details id="cap-debug-box" class="small muted" style="margin-top:8px;" hidden>
          <summary>Capture debug details</summary>
          <pre id="cap-debug-pre" style="white-space:pre-wrap;font-size:11px;margin:4px 0 0;"></pre>
        </details>
      </div>`
      : '';
    const issuerCard = `
      <div class="card">
        <div class="title">${esc(ctx.issuer.name)} <span class="badge">${esc(ctx.issuer.category)}</span></div>
        ${mine.length ? `<label class="small muted">Card on this page<select id="bank-card">${chosenCardId ? '' : '<option value="">Choose the card</option>'}${mine.map((c) => `<option value="${esc(c.walletCardId)}"${c.walletCardId === chosenCardId ? ' selected' : ''}>${esc(c.name)}${c.lastFour ? ` …${esc(c.lastFour)}` : ''}</option>`).join('')}</select></label>` : `<p class="muted">No cards loaded for ${esc(ctx.issuer.name)}.</p>`}
        <p class="small muted" style="margin-top:6px;">${esc(ctx.issuer.termsNote)}</p>
        <div style="display:grid;gap:8px;margin-top:10px;">
          <button id="read-offers" type="button" class="${ctx.preferLoyalty ? 'secondary' : 'primary'}">Read Offers on This Page</button>
          <button id="read-credits" type="button" class="secondary">Read Benefit Credits</button>
        </div>
        <div id="offer-list" class="stack"></div>
        <div id="offer-layout"></div>
      </div>
      <div id="banks"></div>`;
    root.innerHTML = ctx.preferLoyalty ? `${loyaltyCard}${issuerCard}` : `${issuerCard}${loyaltyCard}`;
    root.querySelector('#cap-loyalty')?.addEventListener('click', () => { if (linkedProg) void runLoyaltyCapture(linkedProg.code, progAcct?.accountId); });
    root.querySelector('#cap-override')?.addEventListener('click', () => { if (linkedProg) void runLoyaltyCapture(linkedProg.code, progAcct?.accountId, true); });
    if (progAcct?.accountId) {
      root.querySelector('#fill-login')?.addEventListener('click', () => {
        void (async () => {
          if (!server || !savedState) return;
          const res = await autoFill(server, savedState.token, progAcct.accountId!, tab, {
            run: async (tabId, login, password) => {
              const [out] = await chromeApi().scripting.executeScript({ target: { tabId }, func: fillLoginForm as never, args: [login, password] });
              return out?.result as { filled: boolean; reason?: string } | undefined;
            },
          });
          say(res.message, res.ok ? 'ok' : 'error');
        })();
      });
    }
    root.querySelector('#bank-card')?.addEventListener('change', (e) => {
      const val = (e.target as HTMLSelectElement).value;
      if (!savedState) return;
      savedState.cardFor[chosenKey] = val;
      void chromeApi().storage.local.set({ cardFor: savedState.cardFor });
      if (val && cardAsked === ctx.issuer.code) {
        cardAsked = null;
        void runReadBank(ctx.issuer, 'offers');
        return;
      }
      void render();
    });
    root.querySelector('#read-offers')?.addEventListener('click', () => void runReadBank(ctx.issuer, 'offers'));
    root.querySelector('#read-credits')?.addEventListener('click', () => void runReadBank(ctx.issuer, 'credits', chosenCardId || undefined));
    void showOffers(ctx.issuer);
    void showBanks('banks', ctx.issuer.code);
    return;
  }

  if (ctx.kind === 'program') {
    const p = ctx.program;
    const acct = savedState.loyaltyHousehold?.accounts.find((a) => a.memberId === member?.id && a.programCode === p.code);
    root.innerHTML = `
      <div class="card">
        <div class="title">${esc(p.name)}</div>
        <p class="muted small">${esc(accountNote(savedState.loyaltyHousehold, member, p))}</p>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
          <button id="cap-loyalty" type="button" class="primary">Capture Balance &amp; Cards</button>
          <button id="cap-override" type="button" class="secondary" hidden>Apply Live Reading</button>
          ${acct?.autoLogin && acct.accountId ? `<button id="fill-login" type="button" class="secondary">Fill Sign-In</button>` : ''}
        </div>
        <details id="cap-debug-box" class="small muted" style="margin-top:8px;" hidden>
          <summary>Capture debug details</summary>
          <pre id="cap-debug-pre" style="white-space:pre-wrap;font-size:11px;margin:4px 0 0;"></pre>
        </details>
      </div>
    `;
    root.querySelector('#cap-loyalty')?.addEventListener('click', () => void runLoyaltyCapture(p.code, acct?.accountId));
    root.querySelector('#cap-override')?.addEventListener('click', () => void runLoyaltyCapture(p.code, acct?.accountId, true));
    if (acct?.accountId) {
      root.querySelector('#fill-login')?.addEventListener('click', () => {
        void (async () => {
          if (!server || !savedState) return;
          const res = await autoFill(server, savedState.token, acct.accountId!, tab, {
            run: async (tabId, login, password) => {
              const [out] = await chromeApi().scripting.executeScript({ target: { tabId }, func: fillLoginForm as never, args: [login, password] });
              return out?.result as { filled: boolean; reason?: string } | undefined;
            },
          });
          say(res.message, res.ok ? 'ok' : 'error');
        })();
      });
    }
    return;
  }

  root.innerHTML = `<div class="card"><p>Open a merchant checkout (${MERCHANTS.length} tracked), bank issuer (${ISSUERS.length} supported), or loyalty program (${PROGRAMS.length} supported) in this tab.</p></div><div id="banks"></div>`;
  void showBanks('banks');
}

/** Where offers can be added: each bank the member has cards at, how many offers wait there, and the way to its page. */
async function showBanks(boxId: string, except?: string) {
  const box = document.getElementById(boxId);
  if (!box || !savedState || !server) return;
  const codes = cardsOf(savedState.cardsHousehold, member).map((c) => c.issuerCode).filter((c): c is string => !!c && c !== except);
  if (!codes.length) return;
  const r = await getJson<{ banks: Array<{ code: string; waiting: number; lastReadAt: string | null }> }>(server, savedState.token, `offer-automation/extension/waiting${member?.id ? `?householdMemberId=${encodeURIComponent(member.id)}` : ''}`);
  if (!r.ok || !box.isConnected) return;
  const banks = offerBanks(codes, ISSUERS, r.body.banks);
  if (!banks.length) return;
  box.innerHTML = `<div class="card"><div class="title">Offers at Your ${except ? 'Other ' : ''}Banks</div><ul class="list banks">${banks.map((b) => `<li><div class="main"><div class="name">${esc(b.name)}</div><div class="muted small">${b.lastReadAt ? `${b.waiting ? `${b.waiting} to add` : 'None to add'} · read ${esc(ago(b.lastReadAt))}` : 'Not read yet'}</div></div><button type="button" class="secondary" data-url="${esc(b.url)}" aria-label="Open ${esc(b.name)}'s offers page">Open</button></li>`).join('')}</ul><p class="small muted">Sign in there, wait for the offers to show, then read them here.</p></div>`;
  box.querySelectorAll<HTMLButtonElement>('button[data-url]').forEach((b) => b.addEventListener('click', () => void chromeApi().tabs.create({ url: b.dataset.url!, active: true })));
}

async function runReadBank(issuer: IssuerInfo, kind: 'offers' | 'credits', walletCardId?: string) {
  if (!tab?.id || !tab.url || !savedState || !server) return;
  const chk = checkPage(tab.url, [issuer]);
  if (!chk.ok) return say(chk.reason, 'error');
  const ok = await askAccess([...serverOrigins(savedState.servers), ...bankOrigins(issuer.domains)]);
  if (ok !== true) return say('Allow site access to read this bank page.', 'info');
  say(`Reading ${kind}…`);
  const read = await readBankPage(tab.id, issuer.domains);
  const text = trimText(read.text);
  const path = kind === 'credits' ? 'card-extension/benefits/snapshot' : 'offer-automation/extension/snapshot';
  const payload = kind === 'credits'
    ? { householdMemberId: member?.id, issuerCode: issuer.code, walletCardId, text, capturedAt: new Date().toISOString(), preview: false, ...(read.path ? { pagePath: read.path } : {}) }
    : { issuer: issuer.name, householdMemberId: member?.id, text, capturedAt: new Date().toISOString(), ...(chosenCard(issuer)?.lastFour ? { chosenLastFour: chosenCard(issuer)!.lastFour!.slice(-5) } : {}), ...(read.path ? { pagePath: read.path } : {}) };
  const res = await postJson<{ ownPage?: string; accepted?: boolean; accountId?: string | null; reason?: string; found?: number; enrolled?: number; cardMatched?: boolean; cardLastFour?: string | null; updated?: number }>(server, savedState.token, path, payload);
  if (res.ok && kind === 'offers' && res.body.accountId) {
    const key = `${member?.id ?? '-'}:${issuer.code}`;
    savedState.offerAccountFor[key] = res.body.accountId;
    void chromeApi().storage.local.set({ offerAccountFor: savedState.offerAccountFor });
  }
  const msg = res.ok ? (kind === 'offers' ? offersRead(res.body, cardsOf(savedState.cardsHousehold, member, issuer.code).length) : `${res.body.updated ?? 0} credits updated.`) : res.message;
  await logActivity({ memberId: member?.id ?? null, subjectCode: issuer.code, subjectName: issuer.name, kind, outcome: res.ok ? 'SAVED' : 'FAILED', message: msg });
  say(msg, res.ok ? 'ok' : 'error');
  if (!res.ok || kind !== 'offers') return;
  // the page named the card: show that one as chosen, with its offers
  const seen = res.body.cardMatched && res.body.cardLastFour ? cardsOf(savedState.cardsHousehold, member, issuer.code).filter((c) => c.lastFour?.slice(-4) === res.body.cardLastFour!.slice(-4)) : [];
  if (seen.length === 1) {
    savedState.cardFor[`${member?.id ?? '-'}:${issuer.code}`] = seen[0].walletCardId;
    void chromeApi().storage.local.set({ cardFor: savedState.cardFor });
  }
  cardAsked = res.body.accountId && !res.body.cardMatched && cardsOf(savedState.cardsHousehold, member, issuer.code).length > 1 ? issuer.code : null;
  await renderSiteView();
  showLayout(text);
}

/** Offers missed? The page's layout, without a single digit, to send along. */
function showLayout(text: string) {
  const box = document.getElementById('offer-layout');
  if (!box) return;
  const lines = maskedOfferLines(text);
  box.innerHTML = `<details><summary>Offers missing? Page layout (digits hidden)</summary><pre class="layout">${esc([`${text.length} characters read`, ...(lines.length ? lines : ['no reward lines'])].join('\n'))}</pre></details>`;
}

/** The card the member chose for this bank, or their only one there. */
const chosenCard = (issuer: IssuerInfo) => {
  const mine = cardsOf(savedState?.cardsHousehold ?? null, member, issuer.code);
  const id = savedState?.cardFor[`${member?.id ?? '-'}:${issuer.code}`];
  return mine.find((c) => c.walletCardId === id) ?? (mine.length === 1 ? mine[0] : undefined);
};

const offerQuery = (issuer: IssuerInfo) => {
  const qs = new URLSearchParams({ issuer: issuer.name });
  if (member?.id) qs.set('householdMemberId', member.id);
  const cached = savedState?.offerAccountFor[`${member?.id ?? '-'}:${issuer.code}`];
  if (cached) qs.set('accountId', cached);
  return qs.toString();
};

/** The captured offers with a tick box each. Ticking and pressing Add is the member's approval; nothing is ticked for them except what they approved in PointWise. */
async function showOffers(issuer: IssuerInfo) {
  const box = document.getElementById('offer-list');
  if (!box || !savedState || !server || adding) return;
  const r = await getJson<{ accountId: string | null; offers: OpenOffer[]; pressable: boolean }>(server, savedState.token, `offer-automation/extension/offers?${offerQuery(issuer)}`);
  if (!box.isConnected) return;
  if (!r.ok) {
    box.innerHTML = r.status === 404 ? '' : `<p class="small muted">${esc(r.message)}</p>`;
    return;
  }
  const { accountId, pressable } = r.body;
  // the bank's page shows one card's offers at a time
  const digits = chosenCard(issuer)?.lastFour ?? null;
  const offers = forCard(r.body.offers, digits);
  const others = r.body.offers.length - offers.length;
  if (!accountId || !offers.length) {
    box.innerHTML = '<p class="small muted">No offers waiting. Open the bank\'s offers page and press Read Offers on This Page.</p>' + (others ? `<p class="small muted">${others} on your other cards here. Choose the card above to see them.</p>` : '');
    return;
  }
  const { main, rest } = groupOffers(offers);
  const allowed = pressable || savedState.pressAt[issuer.code] === true;
  const showable = !!offers[0].externalId;
  const choose = allowed || showable;
  const row = (o: OpenOffer) => `<li><label class="check">${choose ? `<input type="checkbox" value="${esc(o.id)}"${ticked.has(o.id) || (o.decision === 'APPROVED' && issuer.code !== 'CAPITAL_ONE') ? ' checked' : ''} />` : ''}<span class="main"><span class="name">${esc(o.merchant)}</span><span class="small muted">${esc(offerTerms(o))}${opensStore.has(o.id) ? ' · open the store from it when you shop' : ''}${o.endsAt ? ` · ends ${esc(o.endsAt.slice(5, 10).replace('-', '/'))}` : ''}</span></span></label></li>`;
  box.innerHTML = `
    <div class="section-title"><span>Offers to add (${offers.length})</span></div>
    ${choose ? `<div class="row-actions"><button id="pick-all" type="button" class="secondary">Select All (${offers.length})</button>${offers.some(isRecommended) ? `<button id="pick-rec" type="button" class="secondary">Select Recommended (${offers.filter(isRecommended).length})</button>` : ''}<button id="pick-none" type="button" class="secondary">Clear</button></div>` : ''}
    ${pressable ? '' : `<details id="press-choice"${allowed ? '' : ' class="card"'}><summary>Automatic adding at ${esc(issuer.name)}: ${allowed ? 'on' : 'off. PointWise can press the buttons for you'}</summary><p class="small">${esc(pressNote(issuer.code, issuer.name))}</p><button id="press-toggle" type="button" class="secondary">${allowed ? 'Turn Off' : 'Turn On Automatic Adding'}</button></details>`}
    ${main.length ? `<ul class="list">${main.map(row).join('')}</ul>` : ''}
    ${rest.length ? `<details${main.length ? '' : ' open'}><summary>Worth less to you (${rest.length})</summary><ul class="list">${rest.map(row).join('')}</ul></details>` : ''}
    ${others ? `<p class="small muted">${others} more on your other cards here. Choose the card above to see them.</p>` : ''}
    ${choose
      ? `<div class="sticky">${allowed ? '<button id="add-offers" type="button" class="primary"></button>' : ''}${showable ? `<button id="show-offers" type="button" class="${allowed ? 'secondary' : 'primary'}"></button>` : ''}<p id="add-note" class="small muted"></p></div>`
      : '<p class="small">Update PointWise on your server to add offers here.</p>'}`;
  box.querySelector('#press-toggle')?.addEventListener('click', () => {
    if (!savedState || adding) return;
    savedState.pressAt = { ...savedState.pressAt, [issuer.code]: !allowed };
    void chromeApi().storage.local.set({ pressAt: savedState.pressAt }).then(() => showOffers(issuer));
  });
  if (!choose) return;
  const boxes = () => Array.from(box.querySelectorAll<HTMLInputElement>('input[type=checkbox]'));
  const add = box.querySelector<HTMLButtonElement>('#add-offers');
  const show = box.querySelector<HTMLButtonElement>('#show-offers');
  const count = () => {
    ticked.clear();
    boxes().filter((b) => b.checked).forEach((b) => ticked.add(b.value));
    const n = ticked.size;
    if (add) {
      add.disabled = !n;
      add.textContent = n ? `Add ${n} ${n === 1 ? 'Offer' : 'Offers'} to Card` : 'Tick the Offers to Add';
    }
    if (show) {
      show.disabled = !n;
      show.textContent = n || add ? 'Show Me Each One' : 'Tick the Offers to Add';
    }
    box.querySelector('#add-note')!.textContent = add
      ? `Presses the bank's own Add button for each offer you ticked, on the page you have open.${n > 20 ? ` Takes about ${counted(Math.ceil((n * 1.4) / 60), 'minute')}; you can stop at any time.` : ''}`
      : `PointWise frames each ticked offer on the page. It doesn't press anything: you press ${issuer.name}'s button. To have it pressed for you, turn on Automatic adding above.`;
  };
  box.onchange = count;
  const pick = (id: string, want: (o: OpenOffer) => boolean) =>
    box.querySelector(id)?.addEventListener('click', () => {
      const ids = new Set(offers.filter(want).map((o) => o.id));
      boxes().forEach((b) => { b.checked = ids.has(b.value); });
      count();
    });
  pick('#pick-all', (o) => !opensStore.has(o.id));
  pick('#pick-rec', (o) => isRecommended(o) && !opensStore.has(o.id));
  pick('#pick-none', () => false);
  const lock = (on: boolean) => {
    adding = on;
    ($('member') as HTMLSelectElement).disabled = on;
    root().querySelectorAll<HTMLInputElement | HTMLButtonElement | HTMLSelectElement>('button, input, select').forEach((b) => { if (b !== add) b.disabled = on; });
  };
  const root = () => $('view-site');
  const run = (work: Promise<void>) =>
    void work
      .catch(() => say('Something went wrong while adding. Read the offers again to see what was added.', 'error'))
      .finally(() => {
        lock(false);
        void renderSiteView();
      });
  add?.addEventListener('click', () => {
    if (adding) {
      stopping = true;
      add.disabled = true;
      add.textContent = 'Stopping…';
      return;
    }
    stopping = false;
    lock(true);
    add.textContent = 'Stop';
    run(addTicked(issuer, accountId, offers.filter((o) => ticked.has(o.id)), !pressable));
  });
  show?.addEventListener('click', () => {
    if (adding) return;
    lock(true);
    run(guideTicked(issuer, accountId, offers.filter((o) => ticked.has(o.id)), box));
  });
  count();
}

async function addTicked(issuer: IssuerInfo, accountId: string, chosen: OpenOffer[], optedIn: boolean) {
  const itemIds = chosen.map((o) => o.id);
  if (!savedState || !server || !itemIds.length) return;
  say('Starting…');
  // asked first: the browser only shows its question right after the click
  if ((await askAccess([...serverOrigins(savedState.servers), ...bankOrigins(issuer.domains)])) !== true) return say('Allow site access to add offers on this bank page.', 'info');
  const page = await currentTab();
  if (!page?.id) return;
  const chk = checkPage(page.url, [issuer]);
  if (!chk.ok) return say(chk.reason, 'error');
  const total = itemIds.length;
  const results: AddResult[] = [];
  let trouble = '';
  for (let at = 0; at < total && !stopping && !trouble; at += ROUND) {
    const approved = await postJson<{ toAdd: AddRequest[] }>(server, savedState.token, 'offer-automation/extension/approve', { accountId, itemIds: itemIds.slice(at, at + ROUND), ...(optedIn ? { memberAllowsPressing: true } : {}) });
    if (!approved.ok) {
      trouble = approved.message;
      break;
    }
    const tell = (done: number) => { if (at + done < total) say(`Adding ${at + done + 1} of ${total}… Leave the bank page open.`); };
    tell(0);
    const toAdd = approved.body.toAdd;
    const round = await addOffers(page.id, toAdd, (url) => checkPage(url, [issuer]).ok, tell, () => stopping, 1200, optedIn);
    results.push(...round);
    if (!stopping && round.length < toAdd.length) trouble = round[round.length - 1]?.outcome === 'FAILURE' ? `Stopped early: the bank's page did not react as expected${round.length >= GIVE_UP ? ` ${GIVE_UP} times in a row` : ''}. Look at it before you go on.` : '';
    // an offer that only opens the store was not refused, so it is not recorded as failed
    const record = round.filter((r) => !r.opensStore);
    if (!record.length) continue;
    const sent = await postJson(server, savedState.token, 'offer-automation/extension/enroll-results', { accountId, results: record });
    if (!sent.ok) trouble = `PointWise could not record it: ${sent.message}`;
    else if (!checkPage((await currentTabById(page.id))?.url, [issuer]).ok) trouble = 'The bank page was left, so the rest was not tried.';
  }
  if (!results.length) return say(trouble || (stopping ? 'Stopped. Nothing was added.' : 'These offers are already on your card.'), trouble ? 'error' : 'info');
  const key = (x: { externalId?: string; cardKey?: string }) => `${x.cardKey}|${x.externalId}`;
  const settled = new Set(results.filter((r) => r.outcome !== 'FAILURE' || r.opensStore).map(key));
  const failed = results.filter((r) => r.outcome === 'FAILURE' && !r.opensStore).length;
  const hint = failed && chosen[0].externalId ? 'They stay ticked: press Show Me Each One to add them yourself.' : '';
  const msg = [stopping ? `Stopped after ${results.length} of ${total}.` : '', addSummary(results), trouble, hint].filter(Boolean).join(' ');
  await logActivity({ memberId: member?.id ?? null, subjectCode: issuer.code, subjectName: issuer.name, kind: 'offers', outcome: failed || trouble || stopping ? 'PARTIAL' : 'ENROLLED', message: msg });
  // what was not added or not tried stays ticked for the next go
  const shops = new Set(results.filter((r) => r.opensStore).map(key));
  chosen.forEach((o) => {
    if (settled.has(key(o))) ticked.delete(o.id);
    if (shops.has(key(o))) opensStore.add(o.id);
  });
  say(msg, failed || trouble ? 'error' : 'ok');
}

/** Goes through the ticked offers on the bank's page: PointWise frames one, the member presses the bank's button. */
async function guideTicked(issuer: IssuerInfo, accountId: string, chosen: OpenOffer[], box: HTMLElement) {
  if (!savedState || !server || !chosen.length) return;
  if ((await askAccess([...serverOrigins(savedState.servers), ...bankOrigins(issuer.domains)])) !== true) return say('Allow site access to show offers on this bank page.', 'info');
  const page = await currentTab();
  if (!page?.id) return;
  const chk = checkPage(page.url, [issuer]);
  if (!chk.ok) return say(chk.reason, 'error');
  let press: 'added' | 'skip' | 'end' | null = null;
  let added = 0;
  let already = 0;
  let trouble = '';
  say('');
  box.innerHTML = `<div class="card guide"><p id="guide-at" class="small muted"></p><p class="name" id="guide-name"></p><p id="guide-terms"></p><p id="guide-say" role="status"></p><button id="guide-added" type="button" class="primary">I Added It</button><div class="row-actions"><button id="guide-skip" type="button" class="secondary">Skip</button><button id="guide-end" type="button" class="secondary">Finish</button></div></div>`;
  for (const k of ['added', 'skip', 'end'] as const) box.querySelector(`#guide-${k}`)!.addEventListener('click', () => { press = k; });
  box.querySelector('.guide')!.scrollIntoView({ block: 'nearest' });
  const text = (id: string, t: string) => { const el = box.querySelector(id)!; if (el.textContent !== t) el.textContent = t; };
  for (const [i, o] of chosen.entries()) {
    const r: AddRequest = { externalId: o.externalId!, cardKey: o.cardKey!, merchantText: o.merchant, terms: o.terms, cardLastFour: o.cardLastFour };
    text('#guide-at', `Offer ${i + 1} of ${chosen.length}`);
    text('#guide-name', o.merchant);
    text('#guide-terms', offerTerms(o));
    press = null;
    let shown = false;
    let everShown = false;
    let outcome: 'SUCCESS' | 'ALREADY_ADDED' | null = null;
    for (;;) {
      if (press) break;
      const here = await currentTabById(page.id);
      if (!here) {
        trouble = 'The bank page was closed.';
        break;
      }
      const v = checkPage(here.url, [issuer]).ok ? await guideOffer(page.id, r, shown ? 'look' : 'show') : null;
      if (press) break;
      if (v?.added) {
        outcome = everShown ? 'SUCCESS' : 'ALREADY_ADDED';
        break;
      }
      if (v?.found) {
        shown = everShown = true;
        text('#guide-say', v.touched ? `Did ${issuer.name} add it? Then press I Added It.` : `Framed in blue on the page. Now press ${issuer.name}'s button there yourself.`);
      } else {
        const was = shown;
        shown = false; // framed again as soon as it is back
        text('#guide-say', v?.otherCard ? `The page shows another card. Switch to …${o.cardLastFour}.` : was || v?.touched ? "If the bank added it, press I Added It. Then go back to the bank's offers list." : "Not on the page right now. Open the bank's offers list and scroll until it shows.");
      }
      await new Promise((f) => setTimeout(f, 700));
    }
    if (press === 'added') outcome = 'SUCCESS';
    if (outcome) {
      const sent = await postJson(server, savedState.token, 'offer-automation/extension/enroll-results', { accountId, results: [{ externalId: r.externalId, cardKey: r.cardKey, outcome }] });
      if (!sent.ok) trouble = `PointWise could not record it: ${sent.message}`;
      else {
        if (outcome === 'ALREADY_ADDED') already++;
        else added++;
        ticked.delete(o.id);
      }
    }
    if (trouble || press === 'end') break;
  }
  await guideOffer(page.id, null, 'clear');
  const msg = [`${added} of ${chosen.length} ${chosen.length === 1 ? 'offer' : 'offers'} added.`, already ? `${already} ${already === 1 ? 'was' : 'were'} already on your card at ${issuer.name}.` : '', trouble].filter(Boolean).join(' ');
  if (added || already) await logActivity({ memberId: member?.id ?? null, subjectCode: issuer.code, subjectName: issuer.name, kind: 'offers', outcome: added + already === chosen.length ? 'ENROLLED' : 'PARTIAL', message: msg });
  say(msg, trouble ? 'error' : added || already ? 'ok' : 'info');
}

async function runLoyaltyCapture(code: string, accountId?: string, confirmOverride = false) {
  if (!tab?.id || !tab.url || !savedState || !server) return;
  const p = PROGRAMS.find((x) => x.code === code);
  if (!p) return;
  const chk = checkCapture(tab.url, code, [p]);
  if (!chk.ok) return say(chk.reason, 'error');
  const ok = await askAccess(loyaltyCaptureOrigins(server, p));
  if (ok !== true) return say('Allow access to capture this loyalty page.', 'info');
  say(confirmOverride ? 'Applying live reading…' : 'Reading balance & cards…');
  const ext = await readLoyaltyExtraction(tab.id);
  const clientDiag = analyzeRewardsExtraction(ext, code);
  if (!confirmOverride && clientDiag.status !== 'NOT_REWARDS_PAGE') {
    say(`${clientDiag.summaryText} Sending…`);
  }
  const res = await sendLoyaltyCapture({
    server,
    token: savedState.token,
    program: p,
    text: ext.text,
    cards: ext.cards,
    reportedTotal: ext.reportedTotal,
    confirmOverride,
    member: member ? { ...memberFields(member), ...(accountId ? { accountId } : {}) } : null,
  });
  const dbgBox = document.getElementById('cap-debug-box') as HTMLDetailsElement | null;
  const dbgPre = document.getElementById('cap-debug-pre') as HTMLPreElement | null;
  if (dbgBox && dbgPre) {
    const serverDiag = res.diagnostics;
    const cardsList = serverDiag?.cardsDiscovered?.length ? serverDiag.cardsDiscovered : ext.cards.map((c) => ({ ...c, programCode: c.inferredProgramCode ?? code }));
    const lines = [
      `Cards discovered: ${cardsList.length}${cardsList.length ? ` (${cardsList.map((c) => `${c.cardName}${c.last4 ? ` ••${c.last4}` : ''}: ${c.balance.toLocaleString('en-US')}`).join('; ')})` : ''}`,
      `Reward programs discovered: ${(serverDiag?.programsDiscovered?.length ? serverDiag.programsDiscovered : clientDiag.programsDiscovered).join(', ') || 'none'}`,
      `Balances extracted: ${serverDiag?.balancesExtracted ?? clientDiag.cardsDiscovered}`,
      `Balances stored: ${serverDiag?.balancesStored ?? 0}`,
      `Validation results: ${serverDiag?.validationResults ?? clientDiag.status}`,
    ];
    if (!cardsList.length && !serverDiag?.balancesExtracted) {
      const seen = maskedRewardLines(ext.text);
      lines.push(`Page text read: ${ext.text.length} characters`, `Reward lines on the page (digits hidden): ${seen.length ? '' : 'none'}`, ...seen.map((l) => `  ${l}`));
    }
    dbgPre.textContent = lines.join('\n');
    dbgBox.hidden = false;
    if (!res.ok || clientDiag.status === 'SELECTOR_MISMATCH') dbgBox.open = true;
  }
  const overrideBtn = document.getElementById('cap-override') as HTMLButtonElement | null;
  if (overrideBtn) overrideBtn.hidden = !res.conflicts;
  if (res.mismatch) {
    say(`${res.message} Switch member in toolbar and recapture.`, 'info');
  } else if (res.review) {
    say(`${res.message} If cards are behind a switcher, switch to each card and click Capture again.`, 'info');
  } else {
    say(res.message, res.ok && !res.conflicts ? 'ok' : res.ok ? 'info' : 'error');
    if (res.ok && ext.hasCardSwitcher && res.verification?.status === 'PARTIAL') {
      say(`${res.message} Switch to remaining cards and click Capture again to complete verification.`, 'info');
    }
  }
}

/** The list is redrawn on every keystroke; the search box keeps the cursor. */
function keepTyping(sel: string) {
  const box = document.querySelector<HTMLInputElement>(sel);
  box?.focus();
  box?.setSelectionRange(box.value.length, box.value.length);
}

function renderCardsView() {
  const root = $('view-cards');
  const cards = cardsOf(savedState?.cardsHousehold, member);
  const q = cardFilter.toLowerCase();
  const shown = cards.filter((c) => !q || c.name.toLowerCase().includes(q) || c.issuerName.toLowerCase().includes(q) || (c.lastFour ?? '').includes(q));
  root.innerHTML = `
    <div class="filters"><input id="card-q" type="search" value="${esc(cardFilter)}" placeholder="Search cards, banks, digits…" /></div>
    <ul class="list">
      ${shown.length ? shown.map((c) => `<li><div class="main"><div class="name">${esc(c.name)}${c.lastFour ? ` …${esc(c.lastFour)}` : ''}</div><div class="muted small">${esc(c.issuerName)} · ${c.credits.length} credit${c.credits.length === 1 ? '' : 's'} tracked</div></div></li>`).join('') : '<li class="muted">No cards match.</li>'}
    </ul>
  `;
  root.querySelector('#card-q')?.addEventListener('input', (e) => {
    cardFilter = (e.target as HTMLInputElement).value;
    renderCardsView();
    keepTyping('#card-q');
  });
}

function renderLoyaltyView() {
  const root = $('view-loyalty');
  const accts = (savedState?.loyaltyHousehold?.accounts ?? []).filter((a) => a.memberId === member?.id);
  const q = loyaltyFilter.toLowerCase();
  const shown = accts.filter((a) => !q || (a.name ?? '').toLowerCase().includes(q) || (a.programCode ?? '').toLowerCase().includes(q));
  root.innerHTML = `
    <div class="filters"><input id="loy-q" type="search" value="${esc(loyaltyFilter)}" placeholder="Search loyalty programs…" /></div>
    <ul class="list">
      ${shown.length ? shown.map((a) => `<li><div class="main"><div class="name">${esc(a.name ?? a.programCode ?? 'Program')}</div><div class="muted small">${typeof a.balance === 'number' ? a.balance.toLocaleString('en-US') : 'No balance'} ${esc(a.unit ?? 'pts')}</div></div></li>`).join('') : '<li class="muted">No loyalty accounts match.</li>'}
    </ul>
  `;
  root.querySelector('#loy-q')?.addEventListener('input', (e) => {
    loyaltyFilter = (e.target as HTMLInputElement).value;
    renderLoyaltyView();
    keepTyping('#loy-q');
  });
}

function renderActivityView() {
  const root = $('view-activity');
  const entries = (savedState?.activity ?? []).filter((a: ActivityEntry) => !member || !a.memberId || a.memberId === member.id);
  root.innerHTML = `<ul class="list">${entries.length ? entries.slice(0, 30).map((e) => `<li><div class="main"><div class="name">${esc(e.subjectName)} <span class="badge">${esc(e.kind)}</span></div><div class="small">${esc(e.message)}</div><div class="muted small">${esc(ago(e.at))}</div></div></li>`).join('') : '<li class="muted">No activity yet.</li>'}</ul>`;
}

function renderSettingsView() {
  const root = $('view-settings');
  const s = savedState;
  root.innerHTML = `
    <div class="card" style="display:grid;gap:10px;">
      <p class="small">${s?.servers.length ? `Connected to ${esc(new URL(s.servers[0]).host)}.` : 'Not connected.'} Pick a server on your home network or type an address, then sign in there.</p>
      <button id="s-find" type="button" class="primary">Find Servers on My Network</button>
    </div>
    <div class="card" style="display:grid;gap:10px;">
      <p class="small muted">Or enter it by hand, with a token.</p>
      <label class="small">PointWise server URL(s), one per line<textarea id="s-urls" rows="2">${esc((s?.servers ?? []).join('\n'))}</textarea></label>
      <label class="small">Companion Token (pw_pat_…)<input id="s-token" type="password" value="${esc(s?.token ?? '')}" placeholder="pw_pat_..." /></label>
      <label class="check small"><input id="s-pill" type="checkbox"${s?.checkoutOverlay !== false ? ' checked' : ''} /> <span>Show floating Checkout Advisor pill on recognized shopping sites</span></label>
      <button id="s-save" type="button" class="secondary">Save & Connect</button>
    </div>
  `;
  root.querySelector('#s-find')?.addEventListener('click', () => openConnect(true));
  root.querySelector('#s-save')?.addEventListener('click', () => {
    void (async () => {
      const urls = cleanServers(($<HTMLTextAreaElement>('s-urls')).value.split(/\n/));
      const tok = ($<HTMLInputElement>('s-token')).value.trim();
      const overlay = ($<HTMLInputElement>('s-pill')).checked;
      if (!urls.length) return say('Enter at least one PointWise server URL.', 'error');
      if (!tokenLooksValid(tok)) return say('Token must start with pw_pat_.', 'error');
      await askAccess(serverOrigins(urls));
      await chromeApi().storage.local.set({ servers: urls, server: urls[0], token: tok, checkoutOverlay: overlay });
      savedState = await loadSaved();
      await connect(true);
    })();
  });
}

async function render() {
  if (adding && view === 'site') return; // the run's own controls stay
  if (view === 'site') await renderSiteView();
  else if (view === 'cards') renderCardsView();
  else if (view === 'loyalty') renderLoyaltyView();
  else if (view === 'activity') renderActivityView();
  else renderSettingsView();
}

(['site', 'cards', 'loyalty', 'activity', 'settings'] as View[]).forEach((v) => {
  $(`tab-${v}`).addEventListener('click', () => setView(v));
});
$('member').addEventListener('change', (e) => {
  const id = (e.target as HTMLSelectElement).value;
  const members = savedState?.cardsHousehold?.members ?? savedState?.loyaltyHousehold?.members ?? [];
  member = members.find((m) => m.id === id) ?? null;
  void chromeApi().storage.local.set({ memberId: member?.id ?? null });
  void render();
});
// connected on the page that opens after installing, while this panel is open
chromeApi().storage.onChanged.addListener((c) => {
  if (!('token' in c)) return;
  void loadSaved().then((s) => {
    if (s.token === savedState?.token) return;
    savedState = s;
    member = null;
    return connect(false);
  });
});
chromeApi().tabs.onActivated.addListener(() => {
  if (view === 'site' && !adding) void renderSiteView();
});
chromeApi().tabs.onUpdated.addListener((id, info) => {
  // only the tab in front: any other tab that finished loading used to redraw the panel
  if (id === tab?.id && info.status === 'complete' && view === 'site' && !adding) void renderSiteView();
});

void (async () => {
  savedState = await loadSaved();
  member = defaultMember(savedState.cardsHousehold ?? savedState.loyaltyHousehold, savedState.memberId);
  renderMembers();
  if (!savedState.servers.length || !tokenLooksValid(savedState.token)) {
    setView('site');
  } else {
    await connect(false);
  }
})();
