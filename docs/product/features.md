# Features

| Status | Meaning |
|---|---|
| **Available** | Works in a normal install and is covered by automated tests |
| **Preview** | Built, but it depends on websites, emails or services we haven't fully confirmed with real accounts, or on data you must add. Check what it reads |
| **Planned** | Doesn't exist yet. See the [roadmap](roadmap.md) |

## Cards

| Feature | Status | Notes |
|---|---|---|
| Wallet with catalog search | Available | 252 US cards from 25 issuers. Most entries haven't been re-checked with the issuer: treat fees and rates as a starting point |
| Best card by category and store | Available | counts caps, rotating categories and your own point values |
| 5/24 count and next open slot | Available | per person, with authorized-user and business-card rules |
| Next-card comparison | Available | first-year and long-term value. Approval odds are rough estimates |
| Annual-fee review and reminders | Available | |
| Product changes and card history | Available | |
| Portfolio by card, person and household | Available | |
| Open dates from credit reports | Available | from PDFs you download yourself |

## Credits and offers

| Feature | Status | Notes |
|---|---|---|
| Credit tracking, monthly to multi-year | Available | built-in list for common cards, and your own |
| The year at a glance | Available | every credit's periods: used, missed, still open, not started |
| Expiry reminders | Available | in the app. Email and push need setup on the server |
| Matching credits to statements | Available | shows what matched, what didn't, and why |
| Offer tracking and alerts | Available | |
| Reading offers with the browser extension | Preview | the whole page, not only what is on the screen. Issuer pages change without notice |
| Adding an offer to your card for you | Preview | only the offers you tick, or all of them, with the bank's own button. At Chase and Capital One it shows each offer and you press the button, unless you turn on automatic adding, which Chase's terms speak against |
| Plan a purchase | Available | compares card, offer and cash-back site |
| Cash-back site rates | Preview | 19 sites known. Rates can be stale, and say how old they are |

## Points and travel

| Feature | Status | Notes |
|---|---|---|
| Balances, status, certificates, memberships | Available | 78 programs and bank currencies built in, plus any you add |
| Balances per card | Available | for banks that hold points per card. An airline or hotel account shown on several cards counts once |
| Expiry warnings | Available | based on each program's policy, where it is known. A date you enter always counts |
| Transfer partners and award planning | Available | estimates, not live award space |
| Trips from confirmation emails | Preview | |
| Reading a balance with the browser extension | Preview | on your click. If it finds nothing, it can show why with every digit hidden |
| Scheduled reading of programs and issuers | Preview | see [sync coverage](sync-coverage.md) |

## Getting data in

| Feature | Status | Notes |
|---|---|---|
| Statement import, PDF and CSV | Available | Chase, American Express and Citi PDFs have been checked against real statements. Other banks: check the preview |
| Spreadsheet import and export | Available | |
| Reading a mailbox (Gmail, Outlook, IMAP) | Preview | read-only, known senders only |
| Forwarded card alerts | Preview | needs an inbound mail service set up on the server |
| Bank connection through Plaid | Preview | tested in Plaid's sandbox only. A paid service |

## Household

| Feature | Status | Notes |
|---|---|---|
| Members with separate and combined views | Available | on Pro |
| A private sign-in for each member | Available | |
| Child members, as authorized users only | Available | |

## Assistant

| Feature | Status | Notes |
|---|---|---|
| Search across everything | Available | ⌘K or Ctrl+K |
| Daily briefing and ranked actions | Available | off until you turn it on. Runs on your server |
| Questions in plain language | Preview | works offline with limited answers, or with a model your administrator adds |
| Tools for other AI apps (MCP) | Preview | public card data only |

## Apps

| Feature | Status | Notes |
|---|---|---|
| Web app, desktop and phone | Available | |
| Light and dark mode | Available | or match the device. Each browser remembers its own choice |
| Installable phone app with notifications | Available | needs an HTTPS address |
| Browser extension (PointWise Companion) | Preview | for Chrome and Edge on a computer. A link from your own server installs and connects it. It isn't in the browser stores |
| Finding your server on the home network | Available | from the extension, or type the address |
| A browser connected for one household member | Available | shows and changes only that member's cards, points and offers |
| Stores near you | Preview | your server needs store locations; none are included |
| Native iPhone and Android apps | Not planned | the web app installs on both |

## Running it

| Feature | Status | Notes |
|---|---|---|
| Version and build on the admin page | Available | |
| One-command install and updates | Available | with a backup, health check and rollback |
| Encrypted nightly backups | Available | |
| Passkeys and two-step sign-in | Available | |
| Export, import and account deletion | Available | |
| Charging for Pro (Stripe, Lemon Squeezy) | Preview | not yet used with real payments |
| Hosted by us | Planned | |
