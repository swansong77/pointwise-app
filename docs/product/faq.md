# Questions and answers

**Is it really free?**
Yes, on your own server, including Pro. You pay only for extras you choose, such as a domain name. See [plans](plans.md).

**Do I have to give it my bank password?**
No. Statements, emails, spreadsheets and the browser extension don't need one. Saving a loyalty sign-in or connecting LoyaltySync or BenefitSync is optional and off until you choose it. See [privacy](../security/privacy.md).

**Does it store my card numbers?**
No. It keeps the card's name and its last four digits (five for American Express), so it can match statements to cards.

**Where is my data?**
In a database on the server PointWise runs on. If that's your computer, it's on your computer.

**If someone else runs the server, can they see my data?**
Yes, whoever controls a server can read its database. Use a server run by someone you trust with your finances.

**Do I need to know how to code?**
No, but whoever installs it should be comfortable following command-line steps. Everyone else in the household just opens a web page.

**Can it run on my Mac, PC or NAS?**
A [Mac](../guides/04-mac.md), a [Windows PC](../guides/05-windows.md), or a machine that runs Docker with at least 4 GB of memory. It works only while that machine is on.

**Is there a phone app?**
PointWise installs from the browser on iPhone and Android and can send notifications. It needs an HTTPS address, which the [phone guide](../guides/07-phone-app.md) sets up for free.

**Is there a dark mode?**
Yes. Open the account menu (your initials) and choose **Light**, **Dark** or **Match device**.

**Is the browser extension in the Chrome store?**
Not yet. Your own PointWise hands it out: the household owner sends a link, and the page behind it explains each step. It takes about three minutes, with nothing to type. [Details](../../extension-companion/README.md).

**Does a family member see everything through the extension?**
No. A browser connected for a member shows and changes only that member's cards, points and offers.

**Does it work outside the United States?**
The card catalog, 5/24 and credit reports are for the US, and amounts are in dollars. You can add other cards by hand.

**How accurate is the card information?**
It's a starting point. Most catalog entries haven't been re-checked with the issuer. Administrators can see which under **Card Data**. Check the issuer's terms before you apply.

**Will it add offers to my cards for me?**
Yes, for the offers you tick, or all of them: the browser extension presses the bank's own button in your own signed-in browser, and checks that the bank took it. At Chase and Capital One it shows you each offer and you press the button, unless you turn on automatic adding there. Chase's terms count scripts as unauthorized use, so Chase could restrict or close your accounts for it. Most Capital One offers have nothing to add: you open the store from the offer each time you shop. This is a preview.

**Does the extension read only what's on my screen?**
No, the whole page, including the part you would have to scroll to. It can't read what the bank hasn't loaded yet. If the list grows as you scroll, or has a "View all" or "Load more" button, use that first. Offers behind another tab need that tab open.

**Does it use AI?**
Only if you want it to. Rankings, 5/24 and reminders are plain calculations. A cloud model gets data only after the administrator adds one and you agree, and then only a masked summary.

**Can I leave?**
Yes. Download everything in **Settings**, or export the loyalty tracker as a spreadsheet. You can delete your account in the same place.

**Can I use it for my business, or offer it to customers?**
The [AGPL](../../LICENSE) allows both. If you change it and let others use it over a network, you must offer them your source code. Please read [the name and logo rules](../../TRADEMARKS.md) too.
