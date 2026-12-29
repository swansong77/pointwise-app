# Privacy and data handling

PointWise runs on your server, or on the server of someone you trust. The PointWise project receives none of your data: the software doesn't report back to us.

Whoever runs the server is responsible for the data on it. The app's **Privacy** page says who that is, once they set `OPERATOR_NAME` and `SUPPORT_EMAIL`.

## What is stored, and what isn't

| Data | Stored | Not stored |
|---|---|---|
| Cards | name, last 4 or 5 digits, dates, fee, limit if you enter it | full number, security code, PIN |
| Statements | transactions, credits, totals | the file |
| Emails | the facts read: amount, merchant, date, balance | the message and attachments |
| Loyalty accounts | balance, status, expiry, account number (encrypted) | the page that was read |
| Credit reports | open and close dates, type of account | the report, your score, your Social Security number |
| Location, in **Nearby** | – | it is used for the search and dropped |
| Your sign-in | email, password hash | the password |

## Sign-ins to other sites

PointWise works without them. Where they can be stored, it is your choice:

| Feature | Default | What is kept | Where it can go |
|---|---|---|---|
| Mailbox reading | off | an app password or permission from Google or Microsoft, encrypted | your mail provider |
| Saved program sign-in | off, and the administrator must turn the feature on | the sign-in, encrypted under its own key | you, the browser extension, or PointWise Sync, for that account. Every use is recorded |
| LoyaltySync, BenefitSync | on for the server, with nothing connected | what you connect, in that service's vault | that program's website |

Saved sign-ins are never offered for Chase or Capital One.

## What leaves your server

| To | When | What |
|---|---|---|
| AwardWallet's public feed | weekly | a request for average point values. Nothing about you |
| Card issuers' public pages | when card data is refreshed | a request for the page. Nothing about you |
| Your mail and push services | when PointWise notifies you | the notification |
| A cloud AI model | only if an administrator adds one **and** you agree | a masked summary, listed in Settings for 90 days |
| Plaid, Stripe, Lemon Squeezy, Google, Apple | only if the administrator sets them up and you use them | what that service needs |

The browser keeps two things: your sign-in, and a cookie with your choice of light or dark (`pw-theme`), which says nothing about you.

There are no ads, trackers or third-party analytics. PointWise counts some actions, such as offers saved, in its own database.

## Household members

The account owner sees everything in the household, including members' cards and points. A member with their own sign-in sees only their own, unless the owner shares the overview. The owner can't see a member's email addresses or notification settings.

Add someone's accounts only with their agreement.

## Your choices

- **See it:** Settings, **Privacy & data**, to download everything as one file.
- **Move it:** the same file can be [imported into another PointWise](../architecture/features/user-data-export.md).
- **Delete it:** the same place. This removes your account, your data and your members' sign-ins from the live database at once. Two things to know:
  - Older backups still hold a copy until they are replaced. By default the last 14 are kept.
  - LoyaltySync and BenefitSync have their own databases. Disconnect your programs before you delete your account.

## If you run a server for others

You are the one privacy law applies to. The in-app Privacy and Terms pages are drafts that describe how the software behaves. Before you open it to the public, have a lawyer adapt them to where you and your users live.
