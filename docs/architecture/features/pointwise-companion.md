# PointWise Companion

One browser extension (`extension-companion/`, Manifest V3, plain TypeScript, no bundler, no remote code) for loyalty balances, card offers, statements, benefit credits and advice at checkout. It took over from two older ones, `extension/` ([loyalty](loyalty-extension.md)) and `extension-offers/` ([cards](cards-extension.md)). Those still build and are still tested, but new work goes here. To install and use it, see the [extension's README](../../../extension-companion/README.md).

Decisions: ADR-019, ADR-031 to ADR-034 and ADR-037 in the [decision log](../decisions.md).

## Parts

| Part | Where |
|---|---|
| Side panel: **This Site**, **Cards**, **Loyalty**, **Activity**, **Settings** | `panel.html`, `src/panel.ts`, `src/view-model.ts` |
| Toolbar popup, which opens the panel | `popup.html`, `src/popup.ts` |
| Loyalty capture | `src/loyalty-capture.ts`, `src/common/loyalty-dom.ts` |
| Offers, statements and benefit credits | `src/cards-capture.ts`, `src/statements.ts` |
| Advice at checkout | `src/checkout-advisor.ts` |
| Optional sign-in filling, which never submits the form | `src/autologin.ts` |
| Lists of programs, banks and stores | `src/*.generated.ts`, written by `scripts/gen-*.ts` from the backend's own lists |

`src/common/` is a copy of what the older extensions share through `extension-common/src/`. **Change both.** Reading rules live in the backend (`domain/loyalty-email.ts`), so most programs improve without a new version of the extension.

## Access

- **One token** per browser, made in **Settings**, **Connections** (`POST /companion/tokens`). It may send loyalty readings, offers and cards, and ask for checkout advice, nothing else. Filling in a saved sign-in is a separate scope that the member turns on. Tokens can be revoked.
- **Sites are asked for one by one.** The extension starts without access to any website. The browser asks when you first use it on a site.
- **It reads on a click**, visible text only. Form fields and passwords are removed before the text leaves the page. The server keeps the values and a hash, not the text.
- **Checkout advice looks the store up locally first.** Only when the site is in the built-in list of stores does the extension ask your server (`GET /companion/recommend`). Other browsing is never sent. The advice is drawn in a closed shadow root with `textContent` only, so the store's page can neither read nor change it.

## Capturing a balance

1. The page's text, the cards on it and any total are sent to `POST /loyalty/ingest/snapshot`.
2. The server reads the text with the program's rules, matches cards to the wallet by their digits, and works out the account's balance: [card balances](loyalty-platform.md#3-card-balances).
3. The panel says what was stored. If a page shows one card at a time, switch to the next and capture again. **Apply Live Reading** appears when the page disagrees with what is stored.

**Capture debug details** is for finding out why a capture failed. When nothing was found, it lists the lines that mention points or miles with every digit replaced (`maskedRewardLines`). When something was found, it shows the real cards and balances, so that version isn't for sharing.

Some pages show a balance without a label, such as "12,345 miles" alone. A program can allow that with `bareBalance` in its rule. It counts only when the page has a single such number. Capital One is the only program that uses it.

## Browsers

| Browser | Build | State |
|---|---|---|
| Chrome, Edge 116 or later | `dist/` | in use, tested |
| Firefox | `dist-firefox/`, with a sidebar | builds. Not tested on real accounts |
| Safari | `dist/` through Apple's converter | not tested |

Raise `version` in `manifest.json` and `manifest.firefox.json` with every change, so people can tell whether their browser has the new one.
