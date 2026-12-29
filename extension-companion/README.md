# PointWise Companion

One browser extension for the things PointWise can't get by itself: card offers, statements, benefit credits and loyalty balances from the page you have open, and advice on which card to use in a store's checkout. It reads a page only when you click, and sends what it read to **your own** server.

It replaces the two older extensions in `extension/` and `extension-offers/`. It isn't in the browser stores yet, so you build it and load it yourself.

## Install

1. Build it, from the top folder of the repository:

   ```bash
   make companion-build
   ```

2. Load it:
   - **Chrome or Edge:** open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick the folder `extension-companion/dist`. Leave the folder where it is, because the browser loads the extension from there every time.
   - **Firefox:** open `about:debugging`, **This Firefox**, **Load Temporary Add-on**, and pick `extension-companion/dist-firefox/manifest.json`. Firefox forgets it when it closes.
   - **Safari:** run `xcrun safari-web-extension-converter extension-companion/dist` on a Mac with Xcode. This hasn't been tested.
3. In PointWise, open **Settings**, **Connections** and press **Create Companion token**. It is shown once.
4. In the extension's **Settings** tab, enter your server's address and the token, then press **Save & Connect**.

## Update

After an update of PointWise, run `make companion-build` again and press the reload arrow on the extension's card at `chrome://extensions`. The version is shown there. Your address and token stay.

## Use

| Tab | What it does |
|---|---|
| **This Site** | what can be done on the page you have open: **Capture Balance & Cards** on a loyalty page, **Read Offers on This Page**, **Enroll Approved Offers** and **Read Benefit Credits** on a bank's page, the best card on a store's page |
| **Cards** | your cards, by bank |
| **Loyalty** | your programs, and when each was last read |
| **Activity** | what the extension did |
| **Settings** | your server, the token, and the checkout advice |

## When a capture finds nothing

Wait until the page shows the balance, then capture again. If it still finds nothing, open **Capture debug details** under the button. It lists the page's reward lines with every digit hidden, so you can add it to a bug report.

When a capture **does** find something, the same box shows your real balances and card digits. Don't share that one.

How it works, and what it may access: [architecture](../docs/architecture/features/pointwise-companion.md).
