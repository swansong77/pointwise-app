# PointWise Companion

One browser extension for the things PointWise can't get by itself: card offers, statements, benefit credits and loyalty balances from the page you have open, and advice on which card to use in a store's checkout. It reads a page only when you click, and sends what it read to **your own** server.

It replaces the two older extensions in `extension/` and `extension-offers/`. It isn't in the browser stores, so each PointWise server hands out its own copy.

## Install, for everyone

1. The household owner opens **Settings**, **Connections** in PointWise, chooses whose browser it is, presses **Make a Setup Link** and sends the link to that person.
2. That person opens the link in Chrome or Edge on their computer. The page there explains each step: download the file, turn on **Developer mode** on the browser's extensions page, and drag the file onto it. There is nothing to unpack.
3. A page opens by itself. They click **Connect**, then **Allow**.

There is no address, password or token to type. A link works once, for seven days. A browser connected for a household member shows and changes **only that member's** cards, points and offers, and the server enforces it. **Mine, for the whole household** is for the owner's own browser.

A member with their own sign-in, whom the owner lets edit their own cards and points, can also start this themselves: **My settings**, **Browser extension**.

The other computer must be able to open the PointWise address: on the home network, or through Tailscale. The extension doesn't work on phones, and Chrome and Edge are the only browsers it installs in this way.

## Connect without a link

For your own computer, or to change the server: open the extension's **Settings** tab and press **Find Servers on My Network**. This page also opens by itself after installing.

1. The extension looks for PointWise on the home network and lists what it finds. That takes about 15 seconds. Pick yours, or type its address instead.
2. Press **Continue**, choose **Allow**, sign in to PointWise if it asks, and press **Connect This Browser**.

Pick only a server you know, because you sign in there next. A server that is reached only through Tailscale or the internet can't be found this way, so type its address. If the list says that this computer can't open the address, sign in to Tailscale on it first.

## Update

After the server was updated, the extension's panel says that a new version is ready. Its **Update** link opens the same steps: download, and drag the new file onto the extensions page. It takes the old one's place, and the browser stays connected.

A connected browser stays connected as long as it's used at least once in 90 days. **Settings**, **Connections** lists the connected browsers and can disconnect each one.

## Install from the source code

For developers, or to use Firefox or Safari.

1. From the top folder of the repository, run `make companion-build`.
2. Load it:
   - **Chrome or Edge:** open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick the folder `extension-companion/dist`. Leave the folder where it is, because the browser loads the extension from there every time.
   - **Firefox:** open `about:debugging`, **This Firefox**, **Load Temporary Add-on**, and pick `extension-companion/dist-firefox/manifest.json`. Firefox forgets it when it closes.
   - **Safari:** run `xcrun safari-web-extension-converter extension-companion/dist` on a Mac with Xcode. This hasn't been tested.
3. Connect it with a setup link, as above. Or press **Create Companion token** in **Settings**, **Connections**, under **For developers**, and enter it with your server's address in the extension's **Settings** tab.

To update, build again and press the reload arrow on the extension's card. This copy and the downloaded one are two different extensions to the browser. Use one of them.

## Use

| Tab | What it does |
|---|---|
| **This Site** | what can be done on the page you have open: **Capture Balance & Cards** on a loyalty page, **Read Offers on This Page**, the list of offers to add, and **Read Benefit Credits** on a bank's page, the best card on a store's page |
| **Cards** | your cards, by bank |
| **Loyalty** | your programs, and when each was last read |
| **Activity** | what the extension did |
| **Settings** | your server, the token, and the checkout advice |

## Add offers to your card

1. Open the bank's offers page and press **Read Offers on This Page**. If the panel asks which card the page is for, choose it and read again.
2. Tick the offers you want, or press **Select All** or **Select Recommended**. Those worth less to you are folded away below, and **Select All** includes them.
3. Press **Add … Offers to Card** and leave the bank's page open. The extension presses the bank's own button for each one, then checks that the bank took it. It says why any were not added. A hundred offers take two to three minutes, and **Stop** ends it early: what was added is kept, and the rest stays ticked.

| Bank | Adding |
|---|---|
| American Express, Citi, Bank of America, Wells Fargo, U.S. Bank | by the extension, for the offers you ticked |
| Chase, Capital One (`capitaloneoffers.com`) | by you. The extension reads the list but presses nothing. Add an offer on the bank's page, read again, and PointWise marks it |

The extension reads and adds from the **whole page**, not only what is on your screen. It can't see what the bank hasn't loaded yet. If the list grows as you scroll, or has a **View all** or **Load more** button, use that first. Offers behind another tab need that tab open. If the bank changes its page, adding may stop working until the extension is updated.

**Offers missing?** After reading, open **Offers missing? Page layout** below the list. It shows how the page writes its offers, with every digit hidden, so you can add it to a bug report.

## When a capture finds nothing

Wait until the page shows the balance, then capture again. If it still finds nothing, open **Capture debug details** under the button. It lists the page's reward lines with every digit hidden, so you can add it to a bug report.

When a capture **does** find something, the same box shows your real balances and card digits. Don't share that one.

How it works, and what it may access: [architecture](../docs/architecture/features/pointwise-companion.md).
