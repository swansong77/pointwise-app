# Loyalty asset management platform

Decisions: ADR-013 to ADR-016 and ADR-037 in `docs/architecture/decisions.md`. Standing rules still apply: no AI provider receives the household's data (the new tools are USER-class), no logins to program sites, free solutions only.

**Principle.** Deterministic engines compute every date, risk and value; models only narrate. Each prediction carries a **confidence** and a **source** (`entered by member`, `program policy`, `balance`), and anything not verified says so.

## 1. What it tracks

| Asset | Table | Notes |
|---|---|---|
| Loyalty accounts (airline, hotel, bank, shopping, dining, cruise, rental car, casino, retail, **custom/future programs**) | `LoyaltyAccount` | per household member; account number encrypted (AES-GCM, `TOKEN_ENC_KEY`) and only the last 4 shown; balance, pending, lifetime, status level and deadline, expiry override, last activity, source, refresh date, transferability, notes |
| Balance history | `LoyaltyEvent` | every change (earn, bonus, purchase, redeem, expire, transfer in/out, adjust, snapshot) with `balanceAfter`; monthly snapshot job |
| Free night, companion, upgrade certificates | `LoyaltyCertificate` | number, issue/expiry, quantity, point cap, restrictions, eligible hotels/routes, blackout, fare classes, transferability, status, potential value, usage |
| Elite status | `EliteStatus` | one row per qualification period; earlier rows are the qualification history; progress, requirement, renewal text, benefits, annual value |
| Memberships | `Membership` | CLEAR, TSA PreCheck, Global Entry, Priority Pass, DragonPass, airline clubs, hotel; member number encrypted; renewal cost and method, auto-renew, linked card |
| Transfer routes | `TransferPartner` (existing) + `TransferBonusRecord` | ratio, current bonus, observed history |
| Award trips | `AwardTrip` | destination, dates, cabin, preferences, latest evaluation |
| Registry | `LoyaltyProgram`, `RewardCurrency` | 15 airlines, 8 hotels, shopping/dining/cruise/rental/casino/retail placeholders, 8 bank currencies, ~55 transfer routes (`seed/loyalty-registry.ts`) |

Existing Travel-page balances (`LoyaltyBalance`) still count in award planning when no account covers them.

## 2. Expiration engine (`domain/loyalty-expiration.ts`)

Policy per program: NEVER · ACTIVITY (N months since last qualifying activity) · FIXED (N months after each point is earned, computed FIFO from the event log) · WHILE_CARD_OPEN · UNKNOWN, with reset conditions (EARN, CARD_SPEND, PORTAL, DINING, PARTNER, PURCHASE, TRANSFER, STAY). A date the member entered always wins (confidence 90).

**Dates PointWise read by itself** (`datedForAll`) come from an email, a statement or a captured page, and `expirySource` says which:
- They count (confidence 70) when the program's points can expire by date.
- When the policy is NEVER or WHILE_CARD_OPEN they raise no alarm. Such a message is usually about a few of the points, a bonus for example. The account mentions the date and asks the member to enter it if it is about all of them.
- When the balance in the same email doesn't fit the account, its date isn't stored either.

Output: expiry date, days left, points at risk, **risk score 0–100** (by days left, +10 when ≥ $500 is at stake), level (NONE / LOW / MEDIUM / HIGH / EXPIRED), **confidence** (verified policy 80–85, unverified 50–60, unknown 15–20, member-entered 90), reason, source.

**Alerts** at 365 / 180 / 90 / 60 / 30 / 14 / 7 / 1 days (`alertThreshold`): daily job `scan-loyalty-expirations` sends one notification per asset, expiry date and threshold (deduplicated; moving the date re-arms it), for points, certificates, memberships and at-risk status. Members can turn them off (`NotificationPreference.loyaltyExpiring`). Wording follows the brief: "120,000 miles at risk of expiration…", "Marriott points expire in 90 days…".

**Activity preservation:** methods ranked by cost and effort, with whether the activity posts before the deadline (earn 1 point, card spend, shopping portal, dining, transfer a small block, buy points, partner purchase, stay/flight). When the program lists its reset conditions, only matching methods are returned, marked confirmed.

**Policy data is not verified.** The registry stores general-knowledge policies with `policyVerified=false`, a source note and low confidence; a policy nobody was sure of is UNKNOWN rather than guessed. Admins can correct a program, and members enter the date they see on the program's site.

## 3. Card balances
A program's page often lists a balance per card. What the account's balance is then depends on whose points they are (`cardBalanceStrategy` in `domain/balance-reconciliation.ts`):

| Points | Rule | Balance |
|---|---|---|
| A bank's own, held per card (Chase, Citi ThankYou, Capital One, Wells Fargo) | `ADDITIVE_CARDS` | the cards added up, checked against the total on the page |
| A bank's own, held in one pool (American Express, Bilt, Bank of America, U.S. Bank) | `SHARED_POOL_ASSOCIATED` | the total on the page. The cards are only linked to it |
| An airline's or a hotel's | `SAME_BALANCE_ON_CARDS` | counted **once**, the newest reading. Two co-brand cards show the same account |

- The dashboard names the card on the row, or lists the digits when there are several.
- A balance stored under an older rule is corrected at the next capture, not before.
- A newer reading settles older balances that still wait for the member's OK (`settleOlder`). Accepting those would bring back an old number.

## 4. Other engines

| Engine | File | Output |
|---|---|---|
| Tracking | `loyalty-tracking.ts` | totals (earned, bonus, purchased, redeemed, expired, transferred), 12-month balance series, growth, best/worst month |
| Certificates | `loyalty-assets.ts` | state (available / expiring / expired / used), **redemption check** (cap, eligible hotels, blackout ranges, expiry before stay, quantity, status), opportunities with the best qualifying hotel and "Potential value: $480." |
| Elite status | same | percent, remaining, pace-based renewal likelihood, risk, headline ("Marriott Platinum: 76% there, needs 12 nights"), actions |
| Memberships | same | expiry wording ("Global Entry expires in 6 months."), renewal window per kind, card credit that can pay for renewal |
| Transfer bonuses | `transfer-bonus.ts` | history stats (count, average, max, interval, seasonality), advice: transfer now (at or above average) / wait (below average, or one is due) / none expected / no data; effective ¢ per point |
| Valuation | `loyalty-valuation.ts` | **current, potential, at-risk, expired, recovered, net annual** by asset type and by member (definitions in the file header) |
| Currency kind | `currency-kind.ts` | which registry currencies are **banks' points** (Membership Rewards, Ultimate Rewards, ThankYou, Capital One Miles, Bilt, PenFed…) and which are an **airline's or hotel's** currency that co-brand cards earn (Frontier Miles, Delta SkyMiles, Hilton Honors Points…). An account linked to a co-brand currency groups with that airline or hotel, in miles for an airline. An unknown currency is a bank only if its name says so or it has transfer partners; otherwise it's Other. Nothing falls into Bank programs by default. |
| Certificate value | `loyalty-assets.ts` `certWorth` | the value entered, else an **estimate** (a free night up to its point cap, from the cap field, "35K" in its name or "up to 40k points" in its restrictions, or a Hyatt "Cat 1-4" night at that category's standard price, at the program's ¢ per point), else **no value yet**. A certificate with no value is still counted; the Overview says how many have none. |
| Forecast | same | next 30 / 90 / 180 days / year / two years across points, certificates, status, memberships, travel credits; past-due listed separately |
| Award trip | `award-trip.ts` | coarse price estimate (flagged), ranking of programs by coverage, cost, expiring points used, preferences, active bonus, transfer time vs departure; certificate matching |

## 5. API (`/loyalty/*`)

`GET programs` · `GET/POST accounts`, `PATCH/DELETE accounts/:id`, `POST accounts/:id/events`, `GET accounts/:id/history` · `GET expirations` · certificates: `GET/POST certificates`, `GET/POST certificates/opportunities`, `POST certificates/:id/check`, `PATCH/DELETE certificates/:id` · `GET/POST/PATCH/DELETE status` · `GET/POST/PATCH/DELETE memberships`, `GET memberships/:id/number` · `GET valuation|forecast|household|dashboard` · `GET transfers` · `POST/GET award-trips`, `DELETE award-trips/:id` · admin `PUT /admin/loyalty/bonus-records`. Workflows `loyalty-review` and `award-trip`; eight agents (Point Expiration, Certificates, Elite Status, Transfer Bonus, Award Travel, Memberships, Redemption, Loyalty Valuation) and seven tools, all USER-class.

## 6. UI

`/loyalty` has one level of navigation (docs/internal/navigation-review.md): Accounts (opens first), Overview, Programs & Balances, Program Credits, Status & Memberships, Transfer Bonuses, Sync & Imports. Certificates are their own section; award travel is under Planning.

**The Overview's numbers and how they relate:**
- **Tiles** (`loyalty-summary.ts`): bank programs, airlines, hotels, other programs, certificates (count, how many have no value yet, and how much is estimated), program credits, cash back (available + pending). **Everything** is those tiles added up, and equals the By member totals added up.
- **Current value** (`loyalty-valuation.ts`) = Everything − pending cash back + elite status value + memberships (pro-rated) + unused card benefit credits. The Overview prints this line with your numbers.
- **Potential value** = current + pending points + pending cash back + status value still within reach.
- **At risk**: points expiring within 180 days, certificates within 90, statuses unlikely to renew, memberships within 90. **Expired**: points and certificates that lapsed. **Recovered**: certificates used and points redeemed in the last year.

## 7. Limits

- **PointWise itself never signs in to a program.** Balances come from emails, statements, the extension, the member, or LoyaltySync, a separate service ([coverage](../../product/sync-coverage.md)). `refreshedAt` and `source` record how fresh a balance is.
- Program policies, transfer ratios and valuations (¢ per point) are unverified planning data.
- Award prices are a coarse estimate unless the member enters the exact points; award availability is not known.
- Transfer-bonus history is only what PointWise has observed (or an admin recorded); it starts empty, so early advice has low confidence.
- Hotel cash prices for certificate valuation are entered by the member; there is no live hotel search.

## 8. Automation
Sources, provenance and conflicts: `docs/internal/loyalty-architecture-review.md`, `docs/architecture/features/email-loyalty-imports.md`, `docs/architecture/features/loyalty-extension.md`. Research: `docs/internal/loyalty-aggregation-research.md`.

| Part | Where |
|---|---|
| Provenance and conflict rules (source scale 100/90/80/75/70/50/25) | `domain/loyalty-provenance.ts` |
| Ingestion funnel, observations, conflict resolution | `loyalty/loyalty-ingest.service.ts` |
| Email / page parser (33 programs), statement parser | `domain/loyalty-email.ts`, `domain/loyalty-statement.ts` |
| Certificate condition engine ("Valid up to 40,000 points.", "Valid for Category 1-4 hotels.", …) | `domain/loyalty-conditions.ts` |
| Refresh priority, schedule, staleness, refresh plan | `domain/loyalty-refresh.ts`, `loyalty/loyalty-automation.service.ts` |
| Health score 0–100 (account, program, household) | `domain/loyalty-health.ts` |
| Weekly audit (the eight questions), recent changes | `loyalty-automation.service.ts`, workflow `loyalty-audit` |
| Jobs | `refresh-loyalty` (hourly, syncs mailboxes for urgent due accounts, flags stale data), `loyalty-audit` (weekly) |
| Expiration alerts | 365 / 180 / 120 / 90 / 60 / 30 / 14 / 7 / 1 days and on expiry; prevention methods carry cost, effort and expected success |
| UI | Loyalty → Accounts, Transfer Bonuses, Sync & Imports; source badges, reliability and refresh confidence on every account |
| Extension | `extension-companion/` ([PointWise Companion](pointwise-companion.md)) |

What "automatic" means: an account updates itself when the member's own mail, statements or browser session supply the data. Stale accounts say exactly what to do. PointWise never signs in to a program.
