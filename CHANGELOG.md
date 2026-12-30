# Changelog

What changed for people who use or run PointWise. A server follows the `main` branch, and **Unreleased**, when it is there, is what `main` has gained since the last numbered release. The admin page shows which version a server runs.

## Unreleased

### Fixed
- Chase: after an offer is added, Chase opens that offer's own page. PointWise read it as a list and stored a store called "Offer details". It now recognizes the page: **Read Offers on This Page** there records that offer as added, and **Show Me Each One** moves on by itself.
- Chase: labels such as "New offers loaded" and "Pay with Freedom" are no longer taken for stores, and a store's line standing inside another offer is read as its own offer. Entries stored that way are removed.

### Changed
- The extension says more clearly that **Show Me Each One** presses nothing, and the switch for **Automatic adding** is above the list of offers.

## 2.3.0 (2026-12-29)

### Added
- Adding offers at Chase and Capital One. PointWise Companion can show the offers you ticked one by one on the bank's page: it frames the offer, you press the bank's button, and it moves on. **Show Me Each One** does the same at every other bank, for offers that couldn't be added.
- Automatic adding at Chase and Capital One, for each bank and browser, off until you turn it on. Chase's terms count scripts as unauthorized use, and the extension says so first. At Capital One only offers with an Activate button can be added; the others open the store when you shop.
- The extension lists your banks with the number of offers waiting at each, and opens their offers pages.

### Changed
- If a page doesn't say which card its offers are for, choosing the card in the extension reads the page again by itself.
- Offers that couldn't be added stay ticked.

### Fixed
- When an offer had no Add button, the extension could press the button of the offer beside it.
- Notes such as "Use in-store only", "Go to website" or "Terms apply." are no longer taken for the store's name.

## 2.2.2 (2026-12-29)

### Fixed
- Offers you added stay added when you read the bank's page again before it has refreshed. PointWise used to take them back. Offers affected by this are put right by the update.

## 2.2.1 (2026-12-29)

### Added
- After reading an offers page, PointWise Companion can show how the page is laid out, with every digit hidden, for when offers are missing.

### Fixed
- Capital One's offers are read from its own offers site, capitaloneoffers.com. PointWise Companion didn't know that site.
- PointWise Companion finds a server on another computer every time. It missed it in some searches.
- An update also restarts the web server when its settings changed. It used to keep the old ones, and the next certificate renewal would have failed.

## 2.2.0 (2026-12-29)

### Added
- **Find your server.** PointWise Companion lists the PointWise servers on your home network. Pick one or type an address, then sign in to connect.

## 2.1.0 (2026-12-29)

After this update, copies of PointWise Companion that were loaded from the source code keep working. New ones are installed with a link.

### A clearer app
- **Home** opens with the three most urgent things, then **Which card to use**. New users get a first step instead of a page of zeros.
- One family of icons replaces emoji, which looked different on every device.
- Settings and **Sign out** are in the account menu, behind your initials.
- **Offers** shows yours first. An offer that fits several cards is listed once, and you pick the card.
- **Spending** starts with your purchases. Ways to bring in more come after.
- **Copilot** starts with the question box, and lists each thing to do once instead of in three columns.
- **Connections** puts what needs you first and folds away what is up to date.
- **Settings**, **Connections** and **Chief of Staff** have links that jump to their parts.
- **Planning** says what each tool is for.
- On a phone, **Wallet**, **Portfolio**, **Spending** and **Loyalty** are readable without scrolling sideways.

### Added
- **Install the browser extension from a link.** In **Settings**, **Connections**, make a setup link and send it to anyone in the household. The page behind it explains each step, and there is nothing to type. The extension says when a new version is ready.
- **A browser for one household member** shows and changes only that member's cards, points and offers. Until now, an extension's token opened the whole household.
- The admin page shows the version, commit and build time of your server.
- **Add offers from PointWise Companion.** After reading a bank's offers page, tick the offers you want in the panel, or **Select All**, and press Add. It used to say "No approved offers", because they could be approved only in PointWise, under Offers, Automation.
- **Dark mode.** Choose **Light**, **Dark** or **Match device** in the account menu or in **Settings**, **Appearance**. Each browser remembers its own choice.
- **Benefits** shows your year: every credit's periods as used, missed, still open or not started, with a line at today.
- **Loyalty** names the card behind a balance on the row itself, or lists the cards' digits when there are several.
- Enter the annual fee you really pay: **Wallet**, **Edit**, **Annual fee you pay**.
- Citi ThankYou Preferred is in the card list.
- Each page has its own name in the browser tab. A wrong address and a crashed page each show a way back.

### Changed
- PointWise Companion stays connected as long as it's used. It used to stop after 90 days.
- PointWise presses no buttons at Chase, whose terms forbid scripts, or at Capital One. It lists the offers, and you add them there.
- The app follows your device's "reduce motion" setting.
- The days left on a credit count to its last usable day on every page. The card page used to show one day more.
- Reminder buttons next to an item say only when they remind you.
- The published API description lists all 544 operations. It had fallen behind at 242.
- PointWise asks before it deletes a backup, an account, a membership or a trip, disconnects a mailbox, bank or sync, or revokes a token.
- Home and Cards show 5/24 for each person. They used to add the household together, a number no bank uses.
- Dates in messages read "Dec 31, 2026", and counts read "1 day" or "2 days".
- A credit's deadline is the last day you can use it, everywhere.
- Analytics says what each number covers, such as "in the last 12 months".
- **Connections** offers PointWise Companion first. The two older extensions are folded away below it.
- The Action Center opens on the first tab that has something in it.
- The local mail catcher is Mailpit. MailHog is no longer maintained and has no Apple silicon version.
- Security and maintenance updates to the server's packages. One without a license is gone.

### Fixed
- An offer counts as added only when the bank's page confirms it, and the panel says why any were not added.
- Adding an offer for one store can no longer press the button of another whose name begins the same, such as Uber and Uber Eats.
- An offer you added is no longer shown as redeemed because the next page you read didn't list it.
- PointWise Companion asks which card an offers page is for when the page doesn't say. Citi's offers used to belong to no card.
- Chase page buttons such as "Back to top", and Capital One's own banners, are no longer saved as offers. Read the offers page again to clear them.
- An offers list with more than 300 offers is read to the end.
- PointWise Companion keeps your choices when another tab finishes loading, and its messages stay in sight.
- Two co-brand cards that show the same airline or hotel account no longer double its balance. A bank's own points, such as Chase or Citi ThankYou, are still added up card by card. A total that was doubled is corrected the next time you capture the page.
- Capital One's rewards page can be captured when it shows only "12,345 miles", without a label. When a capture finds nothing, PointWise Companion's debug details show the page's reward lines with every digit hidden.
- PointWise no longer asks you to OK a balance from an email that is older than the balance read from your card.
- An expiry date read from an email or a page no longer raises an alarm for the whole balance when the program's points don't expire by date, such as Citi ThankYou. A date you enter yourself still counts.
- When an email's balance doesn't fit the account, its expiry date isn't used either. It may be about a few of the points.
- Adding a certificate or a program credit on a slow connection no longer fails with "profileId must be a UUID".
- Chief of Staff recommends the same next card as Next Card and Copilot.
- With no loyalty accounts, no loyalty health is shown. It used to read 100 out of 100.
- PointWise Companion: searching your cards or programs no longer stops after the first letter.
- An authorized-user card costs the fee for an authorized user, not the main card's fee a second time. An amount you entered yourself stays. Household and portfolio totals change if you have such cards.
- An authorized-user card is no longer shown with a welcome bonus to earn.
- Chief of Staff's **Unused credits** includes card credits. It used to show only credits held with loyalty programs.
- Screens that couldn't load their data stayed empty. They now say so and offer another try.
- Pages that were wider than a phone's screen: Home, Household, Chief of Staff, Benefits, Brands, Free Nights and Admin.
- Benefits worth $0 are no longer called missed or expiring.
- An offer pasted as text no longer repeats the store's name and its end date in its title.
- An offer's end date no longer changes with your time zone.
- Capturing a balance that hasn't changed updates its date and source, and ends an earlier "Update failed" at once.
- A card on the bank's points page is matched to your wallet by its digits, even when the wallet has it as a card that earns no points.
- An account whose program sent no new email is shown as out of date, no longer as "Update failed".
- Messages, guides and the browser extension name the **Connections** page. They still used its old name, Integrations.
- `promote-to-prod.sh` can send a release of more than 20 commits. It used to stop before copying anything.
- On a Mac, the deploy scripts pass over a Homebrew `tailscale` command that crashes and use the app's own.
- A certificate that can't be renewed no longer stops an update halfway.
- On a Mac, the background jobs can start when PointWise is on an external drive, and the installer says which permission they need. Their logs are now in `~/Library/Logs/PointWise`.

## 2.0.0 (2026-12-28)

The first public release. Version 1 was never published.

### Added
- Public **Privacy**, **Terms** and **Support** pages, with a footer that links to them and to the source code. Set `OPERATOR_NAME`, `SUPPORT_EMAIL` and `SOURCE_URL` to show who runs your server.
- **PointWise Companion**, one browser extension for cards, offers, loyalty and advice at checkout. It replaces the two older extensions, which still work.
- **Plan a purchase** reads a product link and compares several stores.
- A 60-second setup for new members, and one page for all connections (Settings, Connections).
- Free-night and companion certificates are created from the card benefit that grants them.
- Points are shown per card for Chase, Citi, Capital One and Wells Fargo, and the total is checked against the program's own.
- Optional paid plans through Stripe or Lemon Squeezy, for people who run PointWise for others. Off by default.
- PointWise is licensed under the AGPL-3.0.

### Changed
- The plans page lists only what the plans really differ in.
- `deploy.sh` accepts a branch only in the environment meant for it, and stops when the code is older than the database. To follow another branch, set `PW_DEPLOY_BRANCH`.
- Deploying from GitHub is turned on with the variable `DEPLOY_ENABLED`. The separate example workflow is gone.
- Restore, backup and make-admin act on the install in the folder you run them from.

### Fixed
- `promote-to-prod.sh` removes files that were moved in the repository from their old place on the server. They used to stay there.
- The timer installers no longer add an update check that can't work in a copied folder.
- `bash start.sh` works from a fresh clone. A file the database needs at its first start was missing from the repository.
- Search asks the question you typed. A suggestion that appeared under a resting mouse could be asked instead when you pressed Enter.
- Stores named in card activity are no longer counted as cards that hold points.
- A balance captured for one household member no longer lands on another's account.
- A failed update is no longer retried over and over, or picked up by a later restart.

### Before you update
- One database migration archives stores that were wrongly saved as cards. The update makes a backup first.
- To go back to an older version afterwards, restore that backup. See [Updates and backups](docs/guides/03-automated-deployment.md).
