# Frontend reference

Source: `frontend/src`. App Router; all authenticated pages are client components using TanStack Query against the same-origin API proxy (`/api/v1/*` → NestJS).

## 1. Global structure

| Element | File | Notes |
|---|---|---|
| Root layout | `app/layout.tsx` | `Providers` (SessionProvider, QueryClientProvider) |
| Auth route | `app/api/auth/[...nextauth]/route.ts` | NextAuth handlers |
| Route guard | `middleware.ts` | Redirects to `/login` without a session; `/admin/*` requires `role=ADMIN` |
| App shell | `components/app-shell.tsx`, `components/section-nav.tsx`, `lib/nav.ts` | Header (logo, search, unread badge, account menu with Settings and Sign out), a sidebar of 9 sections, the current section's top tabs (and sub-links), a mobile bottom bar (Home, Search, Actions, Copilot, More), skip link. Admin pages appear as Settings tabs for admins only. See `docs/internal/navigation-review.md` |
| Page titles | `lib/nav.ts` (`pageTitle`), `TabTitle` in `components/app-shell.tsx` | Each page names itself in the browser tab: "Benefits · PointWise" |
| Wrong address, crash | `app/not-found.tsx`, `app/(app)/error.tsx` | A way back home; the error page can try again |
| Loading and failure | `Loading` in `components/ui.tsx`, `components/load-problem.tsx` | A page shows `Loading` until its data is there; it turns into a message with **Try again** when the request fails. `LoadProblem`, in the app shell, covers every request a page stays silent about, except 401, 402, 403 and 404 |
| Removing things | `window.confirm` | Ask before removing anything that is hard to get back |
| Wording | `lib/format.ts` (`shortDate`, `counted`, `months`); in the API `domain/dates.ts` (`niceDay`) and `domain/words.ts` | Dates read "Dec 31, 2026", counts "1 day" and "2 days". Don't put ISO dates or "(s)" in a sentence |
| Long pages | `components/jump-links.tsx` | Chips that jump to a part of the page (Settings, Connections, Chief of Staff) |
| Long lists | `Button variant="link"` | Show the first few and **Show all**: Home's categories (9), offers to add (6), Copilot's list (6), transactions (20) |
| First use | `components/getting-started.tsx` | Home before there is a card: one first step and three other ways to start, no page of zeros |
| UI kit | `components/ui.tsx` | Button, Field, Input, Select, Panel, Badge, EmptyState, Spinner, ErrorText, ProgressBar, PageHeader |
| Data hooks | `lib/queries.ts` | Query keys + `useApiMutation` (invalidates keys on success) |
| API client | `lib/api.ts` | `apiFetch`, `ApiError`, `useApi()` (adds Bearer from session) |

## 2. Pages

| Page | Route | Data (API) | Key interactions | States |
|---|---|---|---|---|
| Landing | `/` | session (server) | Redirect to dashboard if signed in | — |
| Login | `/login` | NextAuth credentials | Email/password; Google/Apple buttons if configured; safe `callbackUrl` (open-redirect protection) | invalid credentials, OAuth error |
| Signup | `/signup` | `POST /auth/register` → signIn | Client password rule mirrors API; redirect to `/wallet?welcome=1` | duplicate email (409) |
| Forgot / Reset password | `/forgot-password`, `/reset-password?token=` | `/auth/forgot-password`, `/auth/reset-password` | Same success message whether or not the account exists | expired token |
| Dashboard | `/dashboard` | `GET /dashboard` | The three most urgent actions; which card to use, by category; then numbers, deadlines, welcome bonuses, annual fees and 5/24 | empty wallet CTA |
| Wallet | `/wallet` | `GET/POST/PATCH/DELETE /wallet/cards`, `/cards?q=`, `/categories` | Search & add card (approval date, last 4 validated); edit nickname/status; activate rotating categories; remove with confirm | plan limit 403 message |
| Offers | `/offers` | `/offers/mine`, `/offers/eligible`, `POST /offers/mine`, `PATCH`, `DELETE`, `POST /offers/custom` | Tabs Active/Redeemed/Expired; sort; add eligible offers; mark redeemed; partial amount; snooze 7 days; favorite; custom offer form | empty per tab, 422 rule errors shown inline |
| Nearby Offers | `/nearby` | `GET /nearby` | Browser geolocation (or demo location); radius; per-store best card + offers | permission denied, no results |
| Merchants | `/merchants` | `/categories`, `/merchants?q=` | Category chips; merchant search (name or domain) | no results |
| Merchant Details | `/merchants/[slug]` | `/recommendations/merchants/:slug`, `/merchants/:slug` | Ranked cards here; my offers here; all current offers | no cards CTA |
| Category | `/categories/[slug]` | `/recommendations/categories/:slug`, pins | Ranked cards; pin/unpin a card for the category | — |
| Reward Calculator | `/calculator` | `/categories`, `/cards`, `/subscription`, `POST /calculator` | Annual spend per category (defaults); optional candidate card (Pro); results table, gross/fees/net; comparison callout | invalid dollar input |
| Notifications | `/notifications` | `/notifications`, read, read-all | Unread styling; view link marks read | all caught up |
| Settings | `/settings` | `/me`, `/subscription`, `/notifications/preferences`, `/me/export`, `DELETE /me` | Profile name; plan cards (month/year/lifetime); cancel/resume; notification toggles and expiring-days; download data; delete account (type DELETE) | — |
| Admin Portal | `/admin` | `/admin/stats`, `/admin/users`, `/admin/audit`, `/admin/jobs/:name/run`, `/admin/offers` | KPIs; run jobs; create catalog offer; user list with role change; audit log | 403 for non-admins (middleware + API) |

### Portfolio revision pages

| Route | Purpose | Data | Key components |
|---|---|---|---|
| `/portfolio` | Active / authorized-user / closed (/applied) cards with fee, benefits used/face, rewards, effective value, break-even; value by card and by cardholder | `GET /portfolio`, `/household/members` | `StatTiles`, `Tabs`, `BarList`, scrollable table region |
| `/benefits` | Available / expiring / completed / missed benefits; log usage; add custom benefit; auto-tracking per benefit (rules or "suggested", latest automatic matches with credit expected / posted, "Not this benefit", edit rules / reset / off) | `GET /benefits/summary`, `/benefits/year`, `/wallet/cards` | `YearPanel`, `ProgressBar`, inline usage form |
| `/five24` | Per-member gauge, next-slot date, counted / not-counted cards with reasons, projection chart; credit-report open-date entry | `GET /five24`, `/credit-reports/accounts` | `Five24Gauge`, `Five24TimelineChart` (inline SVG, list alternative) |
| `/household` | Members with their cards, 5/24 and totals; add/rename/remove members | `GET /household/dashboard` | — |
| `/import` | Upload xlsx/csv → preview rows → commit; CSV template; bank connections (when configured); history | `POST /imports`, `/connections/*` | `FormData` upload (JSON content-type only for string bodies) |
| `/settings` | + benefit alert toggles and browser push opt-in (`/sw.js` service worker) | `/notifications/preferences`, `/notifications/push/*` | `PushToggle` |

| `/assistant` | Chat with an assistant (agent + model picker, suggested spec questions, "data used" trace, demo-model badge, pending actions to confirm, monthly token usage); consent panel first | `/ai/*` | `Answer` (text rendered as plain lines — no HTML) |
| `/settings` | + AI assistant (consent, preferred model, usage) and "Connect an AI app (MCP)" tokens | `/ai/settings`, `/me/tokens` | — |
| `/next-card` | Who should apply next (household pick), ranked cards per member with first-year / ongoing value, return on fee, 5/24 chip, confidence, reasons, warnings; credit-use selector; credit-band picker with approval-odds chips; monthly spend editor | `/household/next-card`, `/recommendations/next-card`, `/me/spend-profile` | `Panel`, `Badge`, `Select` |
| `/travel` | Balances per member (add / remove), best use of each balance with transfer bonuses, award planner, fine-print search (highlighted snippets), partner table | `/me/balances`, `/travel/transfers`, `/travel/plan`, `/transfer-partners` | `Panel`, `Field`, `Badge` |
| `/admin/ops` | Status, problems, DB/Redis latency, queue, scheduled jobs (next / last run), AI model circuits and error rates, MCP and card-source health, 7-day events; refreshes every 15 s | `/admin/ops/health`, `/admin/ops/logs` | `StatTiles`, `Badge` |
| `/import` (credit report) | *Credit reports (Experian, Equifax, TransUnion)*: up to 3 report PDFs and/or pasted text, where to get each report, whose report → preview per card account (opened date / precision, status, AU, limit, reporting bureaus, bureau date disagreement, matched card and how, date conflict) with action Set date / Add card / Skip and replace-date option → result | `/credit-reports/import/preview`, `/credit-reports/import` | `Panel`, `Select` |
| `/spending` | **Automatic import** panel (cards automated N of M with via bank / alert emails / not automated, forwarding address with copy / pause / new address, Gmail steps + filter + confirmation code, *Which card?* assignment, recent alert emails); Spending: 30-day totals, statement PDF or CSV import (card, file, sign override for CSV → preview table with type, category/merchant, matched benefit and why → import result with benefit updates), transaction list (card / matched filters, benefit badges expected / posted) | `/spending/summary`, `/spending/statements/preview`, `/spending/statements`, `/spending/transactions` | `StatTiles`, `Panel`, `Badge` |
| `/admin/catalog` | Card data: review change proposals (old → new, evidence quote, confidence, flags; approve / approve with correction / reject), issuer-page sources (add, refresh now, paste page text), welcome offers vs 24-month median with elevated badge, transfer partners (ratio, days, bonus), **Coverage** (totals; per-issuer personal / business / verified / last researched / to review; filter by institution type; *Research … not checked in 30 days*), **Research** (start DISCOVER/VERIFY runs, "verify unverified cards", run list with tokens/searches/pages, candidates with ✓/? per quoted fact, approve → catalog / change proposals, reject) | `/admin/card-proposals`, `/admin/card-sources`, `/admin/card-research`, `/admin/card-candidates`, `/admin/cards/:id/extract`, `/welcome-bonuses` | `Tabs`, `Table`, `Badge` |
| `/admin/ai` | Providers & write-only keys, models (prices, capabilities, test), assistants, usage & cost, MCP servers (register, check, approve/enable tools) | `/admin/ai/*`, `/admin/mcp/*` | `Tabs`, `BarList`, `StatTiles` |

### The other pages

The sidebar and tabs come from `lib/nav.ts`, which is the list to trust when this one falls behind.

| Section | Routes |
|---|---|
| Home | `/action-center` everything to do, by urgency · `/chief-of-staff` ranked advice and value at risk |
| Cards & Benefits | `/cards` overview · `/wallet/[id]`, `/cards/[id]` one card · `/cards/annual-fees` · `/benefits/audit` credits that matched nothing · `/benefits/reconciliation` · `/offers/inventory` every offer in the household · `/offers/market` welcome offers against their history · `/offers/expirations` · `/offers/savings` · `/offers/automation` · `/offers/intel` |
| Loyalty | `/loyalty` accounts, with `?tab=overview`, `programs`, `credits`, `status`, `transfers`, `sync` and `award` · `/loyalty/accounts/[id]/edit` · `/cashback` cash-back sites |
| Certificates | `/certificates` · `/certificates/free-nights`, `companion`, `upgrades`, `travel-credits` · `/certificates/expirations` · `/certificates/opportunities` |
| Planning | `/planning` · `/offers/plan` one purchase · `/travel/trips` |
| Analytics | `/analytics` · `/analytics/value-created` · `/analytics/spending`, `household`, `offers`, `rewards`, `forecasting` |
| AI Copilot | `/copilot` · `/search` search history |
| Household | `/offers/household` who holds which offer |
| Settings | `/settings/connections` mailboxes, sync and the extension · `/brands` · `/admin/cashback` · `/admin/backup` |
| A member with their own sign-in | `/my` · `/my/household` · `/my/mail` · `/my/briefings` · `/my/notifications` · `/my/settings` |

These old addresses still work and lead to their new place: `/settings/integrations`, `/cards/credits`, `/loyalty/hotels`, `/loyalty/bank-rewards`, `/loyalty/directory`, `/household/dashboard`, `/household/permissions`, `/copilot/agents`, `/copilot/recommendations`, `/copilot/reports`, `/planning/goals` and `/planning/opportunities`.

Charts are plain inline SVG (no chart library, CSP-compatible) with accessible names and text alternatives.

## 3. State management

- **Server state:** TanStack Query. Defaults: `staleTime 30s`, no refetch on focus, no retry on 4xx. Mutations invalidate affected keys (e.g. a wallet change invalidates `wallet` and `dashboard`).
- **Session state:** NextAuth JWT session (`accessToken`, `role`, `error`). `SessionProvider` refetches every 5 min; the JWT callback refreshes backend tokens 60 s before expiry. A `RefreshAccessTokenError` triggers sign-out.
- **Local UI state:** React `useState` only. No global client store is needed.

## 4. Design system

- **Light and dark.** `lib/palette.ts` holds both palettes; `tailwind.config.ts` turns them into CSS variables, so `bg-white text-slate-900` follows the theme. Don't write `dark:` classes or hex colors. Use `bg-white` for a panel, `bg-raised` for the selected one in a row of choices, and `bg-[#fff]` only where white must stay white (a logo's tile). `test/palette.test.ts` checks the contrast of both.
- The choice (`light`, `dark` or `system`) is in the `pw-theme` cookie (`lib/theme.ts`). The server puts it on `<html data-theme>`, so the first paint is right. It holds no personal data.
- Tailwind with a `brand` (indigo) palette and slate neutrals; rounded-2xl panels. Every icon comes from `components/icon.tsx` (Lucide, ISC license), by name; the card catalog's category icons use the same names. No emoji: they look different on every device.
- Card identity is shown as a color swatch derived from the card's `color`.
- Money is always formatted from integer cents (`lib/format.ts`).

## 5. Accessibility (WCAG 2.2 AA targets)

Skip link; `aria-current` on the active nav item; labelled inputs via `Field`; `role="alert"` for errors; `role="status"` for loading/success; `role="progressbar"` with values; tabs implement `role="tablist"/"tab"` with `aria-selected`; buttons have accessible names (e.g. "Add Contoso Gold"); visible focus rings; color is never the only status signal (badges include text).

## 6. Security (client)

CSP (`default-src 'self'`, no third-party scripts), `frame-ancestors 'none'`, nosniff, strict referrer, `Permissions-Policy` (geolocation self only). No tokens in `localStorage`. All API calls go same-origin. `callbackUrl` is sanitized. `lastFour` is validated client- and server-side, and full card numbers are never accepted.

## 7. Testing hooks

Stable `data-testid` attributes: `login-submit`, `signup-submit`, `stats`, `best-by-category`, `expiring-offers`, `bonuses`, `renewals`, `five-twenty-four`, `add-card-panel`, `card-search-results`, `wallet-card`, `wallet-list`, `offer-row`, `offer-list`, `eligible-offers`, `custom-offer-form`, `redeem`, `demo-location`, `nearby-item`, `merchant-results`, `merchant-ranking`, `category-ranking`, `calculate`, `calc-results`, `gross`, `net`, `comparison`, `notification`, `read-all`, `plan-month|year|lifetime`, `cancel-subscription`, `export-data`, `admin-stats`, `admin-jobs`, `admin-users`, `nav-notifications`, `unread-badge`, `sign-out`.

## Design rules

1. **The answer first.** A page opens on what people came for: what to do on Home, purchases on Spending, their own offers on Offers. Setup and settings follow.
2. **Say it once.** A section's overview says what its pages are for (`components/tool-cards.tsx`) rather than repeating the tabs. The same item is never listed twice on a page, and advice that fits most rows stands above them.
3. **Show a state only when it matters.** An open card needs no "open" label.
4. **One main action** per item, as a button. The quieter ones sit at the end of the row.
5. **Phones are not small desktops.** Text gets the full width and actions their own line. A table keeps the numbers that decide and drops the rest. Filters fold away.
6. **Plain words.** "By Dec 31, 2026", "Takes about 10 min". No score without its explanation next to it.
