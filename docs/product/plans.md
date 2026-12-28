# Plans and pricing

## On your own server: free

Both plans cost nothing when you run PointWise yourself. Open **Settings**, **Subscription**, and choose **Pro**.

| | Free | Pro |
|---|---|---|
| Cards in your wallet | 5 | unlimited |
| Offers you track | 20 | unlimited |
| Household members | just you | everyone |
| Alerts for offers you describe | – | ✓ |
| Compare a new card in the calculator | – | ✓ |

Everything else is the same on both: credits, points, statements, the assistant, the extension, backups and security.

You pay only for what you choose to add, such as a domain name, a rented server, a cloud AI model or Plaid. None of them is required.

## If you run PointWise for other people

The software includes paid plans for operators, through Stripe or Lemon Squeezy: $7.99 a month, $59.99 a year with a 7-day trial, or $149.99 once. This is off by default and **hasn't been used with real payments yet**, so test it with your provider's test mode. Settings are in [environment variables](../environment-variables.md).

If you charge for PointWise, you're the seller. You are responsible for your own terms, taxes, refunds and privacy notice. The [AGPL](../../LICENSE) also asks you to offer your users the source code of the version you run.

## Hosted by us: planned

A hosted PointWise, for people who don't want to run a server, is on the [roadmap](roadmap.md). It has no date, and prices will be set when it exists.

## For developers

Limits are defined in `backend/src/domain/entitlements.ts`. The in-app plans page is tested against them, so change both together, and this page too.
