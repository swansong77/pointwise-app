# Security overview

How PointWise protects a household's data, and what it doesn't do yet. For people deciding whether to trust it, and for those reviewing it. No outside firm has audited PointWise.

## Signing in

- Passwords are hashed with Argon2id. Repeated wrong guesses slow down each further attempt on that account.
- Passkeys, and two-step sign-in with an authenticator app and recovery codes.
- Sessions use tokens that expire after 15 minutes and refresh tokens that work once. If a used one appears again, that sign-in is closed everywhere and the owner is told.
- A new server is private: sign-up is closed, and the administrator creates accounts.

## Who can see what

- Every request is checked against the owner of the data.
- A household member with their own sign-in reaches only pages meant for members, and only their own data unless the owner shares the overview.
- Access tokens for the extension and other apps can do only what they were made for, and can be revoked.
- A browser connected for a household member reaches only that member's cards, points and offers, whatever the extension asks for. Setup links work once, for seven days, and are stored as hashes.
- A server tells browser extensions on the home network its address, so they can find it. It tells web pages nothing, and nothing about the household.
- The extension presses a bank's own Add button only for offers you ticked, and nothing else on a bank's page. At Chase and Capital One it presses nothing unless the member turned on automatic adding for that bank in their own browser. Without that, the server refuses to approve offers for the extension there. The mode that shows offers one by one contains no code that clicks. A token stolen from the extension could claim that choice, but it can't press anything at a bank.
- **Whoever controls the server can read its database.** Encryption protects the items below, not everything.

## Encryption

| What | How |
|---|---|
| Traffic | HTTPS with automatic certificates, when installed with a domain name or Tailscale. A plain home-network install has none |
| Bank links, mailbox passwords, loyalty numbers, two-step secrets | AES-256-GCM, with a key kept outside the database |
| Saved program sign-ins | the same, with a separate key. The feature is off until the administrator sets that key |
| Connections in LoyaltySync and BenefitSync | in each service's own vault, with a key per tenant |
| Backups | encrypted with your passphrase. **Without it they can't be read, by anyone** |
| Cards, purchases and balances | not encrypted separately. Use full-disk encryption on the server |

## Outside connections

- The main app never signs in to a bank or loyalty program. Two separate services do, with their own databases, and only for connections a member makes.
- Addresses that users or administrators enter are checked, so the server can't be used to reach into a private network.
- Messages from payment, bank and sync services are accepted only with a valid signature.
- Pages use a strict content security policy, and logos are served from your own server.

## AI

- Cloud models are off by default. They need an administrator to add one, and each member's consent.
- What is sent is masked first: no names, card numbers or exact amounts. A log of it is kept for 90 days and shown in Settings.
- An assistant can't change anything without your confirmation.

## Known weaknesses

| Weakness | What it means | Plan |
|---|---|---|
| The browser holds a short-lived access token | a script injected into the page could use it for up to 15 minutes. The content security policy is the main defense | keep it on the server |
| Sign-in tokens use one shared secret | changing it signs everyone out | separate signing keys |
| Encryption keys can't be changed in place | if a key leaks, saved connections must be entered again | a key-change command |
| Most history has no time limit | old activity stays until the account is deleted | retention settings |
| Some limits assume a single server | don't run several API copies yet | shared limits |

The [threat model](threat-model.md) has the full list and the reasoning. [Sync services](sync-services.md) covers LoyaltySync and BenefitSync.

## If you run a server

1. Use the production installer, never `start.sh`.
2. Keep `.env` and the backup passphrase in a password manager.
3. Turn on disk encryption and automatic system updates.
4. Turn on two-step sign-in or a passkey for the administrator.
5. Test a restore before you need one: [backup and restore](../guides/backup-restore.md).

Found a problem? [Report it privately](../../SECURITY.md).
