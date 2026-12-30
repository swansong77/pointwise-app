# PointWise Companion

One browser extension (`extension-companion/`, Manifest V3, plain TypeScript, no bundler, no remote code) for loyalty balances, card offers, statements, benefit credits and advice at checkout. It took over from two older ones, `extension/` ([loyalty](loyalty-extension.md)) and `extension-offers/` ([cards](cards-extension.md)). Those still build and are still tested, but new work goes here. To install and use it, see the [extension's README](../../../extension-companion/README.md).

Decisions: ADR-019, ADR-031 to ADR-034, ADR-037 to ADR-039 in the [decision log](../decisions.md).

## Parts

| Part | Where |
|---|---|
| Side panel: **This Site**, **Cards**, **Loyalty**, **Activity**, **Settings** | `panel.html`, `src/panel.ts`, `src/view-model.ts` |
| Toolbar popup, which opens the panel | `popup.html`, `src/popup.ts` |
| Loyalty capture | `src/loyalty-capture.ts`, `src/common/loyalty-dom.ts` |
| Offers, statements and benefit credits | `src/cards-capture.ts`, `src/statements.ts` |
| Advice at checkout | `src/checkout-advisor.ts` |
| Optional sign-in filling, which never submits the form | `src/autologin.ts` |
| Finding a server, and connecting | `connect.html`, `src/connect.ts`, `src/setup.ts`, `src/find.ts` |
| Lists of programs, banks and stores | `src/*.generated.ts`, written by `scripts/gen-*.ts` from the backend's own lists |

`src/common/` is a copy of what the older extensions share through `extension-common/src/`. **Change both.** Reading rules live in the backend (`domain/loyalty-email.ts`), so most programs improve without a new version of the extension.

## Access

- **One token** per browser, made by a setup link (below). It may send loyalty readings, offers and cards, and ask for checkout advice, nothing else. Filling in a saved sign-in is a separate scope that the member turns on. It can be revoked, and ends after 90 days without use.
- **A token may be limited to one member** (`PersonalAccessToken.profileId`). `common/extension-token.ts` resolves every token an extension uses, and `ownMember` and `withinReach` keep a member's token to that member: contexts are filtered, naming another member is refused, and another member's account looks like one that doesn't exist. What is assigned to nobody belongs to the primary member. Every other use of a token refuses a limited one. `test/integration/extension-setup.int-spec.ts` goes through every endpoint.
- **Sites are asked for one by one.** The extension starts without access to any website. The browser asks when you first use it on a site.
- **It reads on a click**, visible text only. Form fields and passwords are removed before the text leaves the page. The server keeps the values and a hash, not the text.
- **Checkout advice looks the store up locally first.** Only when the site is in the built-in list of stores does the extension ask your server (`GET /companion/recommend`). Other browsing is never sent. The advice is drawn in a closed shadow root with `textContent` only, so the store's page can neither read nor change it.

## Installing and connecting

1. `POST /companion/setup-links` (the owner, for a member or for the household) or `POST /companion/my-setup-link` (a member who may edit) makes a one-time code. It is stored as a hash in `ExtensionSetup` and lasts seven days. It travels in the link's fragment, `/extension#code`, so it isn't in server logs.
2. `/extension` (`components/extension-install.tsx`) is public. It shows the steps for the browser it is opened in, and offers `/downloads/pointwise-companion.zip`. The web app's image builds that file from `extension-companion/` through the named build context `companion` (`frontend/Dockerfile`, `scripts/pack.mjs`).
3. Chrome and Edge unpack a ZIP that is dropped on their extensions page while Developer mode is on, and keep the files themselves. The packed manifest carries a fixed public key, so every copy has the same ID and a newer file replaces the older one.
4. When it is installed, the extension looks for an open setup page and opens `connect.html`. **Connect** asks for permission for that one server and exchanges the code at `POST /companion/setup/claim` (ten tries a minute). The setup page asks `POST /companion/setup/status` until it can say that the browser is connected.
5. The panel compares its version with `/downloads/companion.json` and offers the update.

A link from a stranger could try to connect a browser to a stranger's server. That's why the extension names the server and connects only on a click.

## Finding a server

`connect.html` opens by itself after installing, and from the Settings tab. Without a setup page in another tab, it lets the person pick a server or type an address (`src/find.ts`, `src/connect.ts`). It searches only when the button is pressed.

1. **Where.** The browser's own list for calls (WebRTC, nothing is sent) gives the computer's addresses. For each home network that means 254 addresses, on port 80. Docker's and Tailscale's ranges are left out. PointWise pages that are open, and this computer, are asked first.
2. **A knock.** A WebSocket is tried at every address of a network at once, to see whether anything reacts. Ordinary requests must not be used here. In Chrome 159, an unanswered request keeps its slot for about half a minute after it was cancelled, and with all 256 taken, no tab loads anything. WebSockets have slots of their own. After about 16 failures Chrome holds each new WebSocket back for 1 to 5 seconds, so a knock waits 7 seconds. A shorter wait misses servers.
3. **The question.** Those that reacted are asked `POST /discover`, 24 at a time, for a second each. It stops after 200 without an answer. The web app answers with its address (`NEXTAUTH_URL`), and only when the asker is a browser extension. A web page gets a 404, so no website can find out that PointWise runs in someone's home. It is a POST because browsers always name the asker on those, but not on a GET from an extension that may already open the server.
4. **Can it be opened?** The extension asks the address it was given as well, and says when this computer can't reach it.
5. **Connecting.** `/extension/new` needs a sign-in. The owner chooses whose browser it is, and a member gets their own. It makes a one-time code as above, and the waiting extension takes it from that tab, for the chosen server only.

In hybrid access, `Caddyfile.hybrid` answers `/discover` on plain http and sends everything else to https. With Tailscale access or a public domain, the server doesn't answer on the home network, and the address must be typed.

## Capturing a balance

1. The page's text, the cards on it and any total are sent to `POST /loyalty/ingest/snapshot`.
2. The server reads the text with the program's rules, matches cards to the wallet by their digits, and works out the account's balance: [card balances](loyalty-platform.md#3-card-balances).
3. The panel says what was stored. If a page shows one card at a time, switch to the next and capture again. **Apply Live Reading** appears when the page disagrees with what is stored.

**Capture debug details** is for finding out why a capture failed. When nothing was found, it lists the lines that mention points or miles with every digit replaced (`maskedRewardLines`). When something was found, it shows the real cards and balances, so that version isn't for sharing.

Some pages show a balance without a label, such as "12,345 miles" alone. A program can allow that with `bareBalance` in its rule. It counts only when the page has a single such number. Capital One is the only program that uses it.

## Adding offers

1. `POST /offer-automation/extension/snapshot` stores the offers. The text is the whole loaded page in every frame, off-screen parts and folded sections included, up to 60,000 characters. What the bank loads only on scrolling isn't there yet. The page's own card digits decide which card they are for. When it shows none, the card chosen in the panel counts (`chosenLastFour`).
2. `GET /offer-automation/extension/offers` lists what isn't on the card yet, and says whether the bank's buttons may be pressed (`pressable`). They may not when the issuer catalog says `scripted: false`: Chase, whose terms forbid scripts, and Capital One. There the member can turn on automatic adding for the bank in this browser (`pressAt` in the extension's storage), and the panel sends `memberAllowsPressing` when it asks for approval ([ADR-040](../decisions.md)).
3. `POST /offer-automation/extension/approve` takes the ticked offers. Ticking and pressing **Add** is the member's approval (ADR-038).
4. The panel works in rounds of 50: approve, press, check, record. Stopping or leaving the page loses at most the record of the round it is in, and the next reading restores that.
5. `addOffers` presses one at a time (`pageAddScript`). A button belongs to an offer when a line of its block **is** the store's name, so "Uber" never presses "Uber Eats". Two offers of one store are told apart by their terms. The search outwards from a button stops where a second offer begins, so an offer without a button never gets its neighbour's.
6. It looks again after about one and four seconds. An offer whose Add button is still there counts as not added. The results go to `POST /offer-automation/extension/enroll-results`.
7. At Chase and Capital One (`careful`), each offer is checked before the next. If the press opened the offer's own page, the extension presses Add there when that page has it, and goes back to the list. It stops after five misses in a row, or when it can't get back. Nothing is hidden from the bank, and a check the bank asks for isn't answered.

**Showing offers one by one** (`src/guide.ts`, `guideTicked` in the panel) works at every bank. `pageGuideScript` scrolls to the offer and draws a frame around it. The panel looks about every 0.7 seconds. It records the offer when its block says it was added, or when the member presses **I Added It**. A click without a visible sign is never taken as added. The file contains no click.

**An offer's own page** (Chase opens it after a press) has the full terms under "Offer details", then a badge, then similar offers. `parseOfferPage` returns it as `ownPage`, never as a store. `ingestOwnPage` finds the one stored offer of that card whose store the terms name and whose reward they repeat, and records it as added when the badge says so. It adds and removes nothing else. The layout comes from what one member's readings stored (Dec 2026).

**The list of banks** comes from `GET /offer-automation/extension/waiting`: per bank, how many offers wait and when its page was last read. A token limited to one member gets that member's only.

A later reading can correct this. If the page tells added offers apart and still lists one as not added, it becomes available again, but only six hours after it was added. Until the bank's page is loaded again, it goes on listing what was just added. An added offer that is missing from a page read in the browser stays added, because the page may show one tab only.

Capital One's offers are on a site of their own, `capitaloneoffers.com`. There a store may be a logo only, so the picture's description is read as its name, on that site alone. Rates such as "Up to 8X miles" are kept as text, because they aren't a number of miles. Capital One Offers is mostly a shopping portal: the store is opened from the offer for each purchase, so there is nothing to add. Such an offer is reported as `opensStore`, never pressed and not recorded as a failure. Only offers with an Activate or Add button are pressed.

**Checked on real pages:** reading, for American Express, Chase, Citi and Capital One. Pressing, for American Express. At the other banks it has only been tested on copies made for the tests.

## Browsers

| Browser | Build | State |
|---|---|---|
| Chrome, Edge 116 or later | `dist/` | in use, tested |
| Firefox | `dist-firefox/`, with a sidebar | builds. Not tested on real accounts |
| Safari | `dist/` through Apple's converter | not tested |

Raise `version` in `manifest.json` and `manifest.firefox.json` with every change, so people can tell whether their browser has the new one.
