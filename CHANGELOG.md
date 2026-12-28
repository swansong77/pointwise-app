# Changelog

What changed for people who use or run PointWise. A server follows the `main` branch, and **Unreleased** is what `main` has gained since the last numbered release.

## Unreleased

Nothing yet.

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
