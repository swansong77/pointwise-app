<p align="center"><img src="frontend/public/logo/pointwise-logo.svg" alt="PointWise" width="280" /></p>

<h3 align="center">Your household's cards, credits and points, on your own server.</h3>

PointWise tells you which card to use, warns you before a credit or a pile of points expires, and keeps count of everyone's cards, 5/24 status and annual fees. It is open source and you run it yourself, so your financial life isn't stored in somebody else's cloud.

<p align="center"><img src="docs/images/dashboard.png" alt="The Today page: value at risk, and the most urgent points, offers and credits in order" width="860" /></p>

<p align="center"><sub>Every screenshot here shows a fictional household with fictional cards.</sub></p>

## What it does

| | |
|---|---|
| **Best card, every time** | Ranks your cards by store and category, counting caps, rotating categories and what your points are worth to you. |
| **Credits you already paid for** | Tracks monthly to multi-year card credits, matches them to your statements, and reminds you before they reset. One chart shows the whole year: used, missed and still open. |
| **The whole household** | One view across everyone's cards, with 5/24 counted per person. Members can have a private sign-in of their own. |
| **Points and miles** | Balances, elite status, free nights and expiry dates, each with where the number came from and how far to trust it. |
| **Card offers** | Reads a bank's offers page with the browser extension, then adds the ones you tick with the bank's own button. A preview. At Chase and Capital One it shows each offer and you press the button, unless you turn on automatic adding. |
| **Plan a purchase** | Combines card, offer and cash-back site for one purchase, and shows the math. |
| **Your next card** | Compares first-year and long-term value, and what an application does to 5/24. |

| Credits, with what's left and when it ends | Who has room for another card |
|---|---|
| <img src="docs/images/benefits.png" alt="The Benefits page: a chart of the year with each credit's periods as used, missed, still open or not started" /> | <img src="docs/images/five24.png" alt="The 5/24 page: a gauge at 5 of 24, and the dates when older cards stop counting" /> |

It works in a browser on your computer and phone, in light or dark:

<p align="center"><img src="docs/images/benefits-dark.png" alt="The same Benefits page in dark mode" width="860" /></p>

[See every feature and how ready it is](docs/product/features.md).

## How your data gets in

Drop in statements (PDF or CSV), connect a mailbox, forward card alerts, import a spreadsheet, or use the browser extension on a page you already have open. Each import shows a preview or keeps a record of what it changed.

None of that needs a bank password. Two optional features can keep a sign-in for you, and both are off until you choose them. [How PointWise handles your data](docs/security/privacy.md).

## What to know before you start

- **You run it.** You need a computer or small server with Docker, and some comfort with a command line. A hosted version is planned but doesn't exist yet.
- **Reading accounts automatically is a preview.** There are recipes for 71 loyalty programs and 39 card issuers. So far only Hilton Honors has been confirmed with a real account. [Sync coverage](docs/product/sync-coverage.md).
- **Card data can be out of date.** The 252-card US catalog is a starting point. Check the issuer's terms before you apply.
- **It isn't financial advice,** and PointWise isn't affiliated with any bank, card network or loyalty program.

## Try it

You need [Docker](https://docs.docker.com/get-docker/) with Compose v2, Git, and about 6 GB of disk.

```bash
git clone https://github.com/swansong77/pointwise-app.git
cd pointwise-app
bash start.sh
```

The first start builds everything and takes a while. When it finishes, open http://localhost:3000 and sign in as the sample household: `family@pointwise.local`, password `Family12345!`.

This is for trying it out on your own machine. It has published passwords and open ports, so don't put it on a network or enter real data.

## Install it for real

```bash
curl -fsSL https://raw.githubusercontent.com/swansong77/pointwise-app/main/deploy/get.sh | sudo bash -s -- \
  --domain pointwise.example.com --admin-email you@example.com
```

That sets up a fresh Linux server with HTTPS, your administrator account, private secrets and closed sign-up. Prefer to read the script first, or stay on your home network? See the [install guide](docs/guides/02-self-host-install.md).

## Documentation

| I want to… | Read |
|---|---|
| start using it with my household | [Getting started](docs/guides/06-getting-started.md) |
| install, update or back it up | [Install](docs/guides/02-self-host-install.md) · [Updates and backups](docs/guides/03-automated-deployment.md) · [Home server](docs/guides/09-home-server.md) |
| have it on my phone | [Phone app](docs/guides/07-phone-app.md) |
| know what it can do, and what's next | [Features](docs/product/features.md) · [Plans](docs/product/plans.md) · [Roadmap](docs/product/roadmap.md) · [FAQ](docs/product/faq.md) |
| check how it protects my data | [Security](docs/security/overview.md) · [Privacy](docs/security/privacy.md) |
| work on the code | [Contributing](CONTRIBUTING.md) · [Local development](docs/guides/01-local-development.md) · [Architecture](docs/architecture/overview.md) |

The [documentation index](docs/README.md) has everything else.

## Built with

NestJS, Next.js, PostgreSQL, Prisma, Redis and BullMQ, all in Docker. Loyalty and card syncing run as two separate services, so the main app never signs in to anything. [Architecture overview](docs/architecture/overview.md).

## Help and security

Questions and bugs: [SUPPORT.md](SUPPORT.md). Security problems: please report them privately, as described in [SECURITY.md](SECURITY.md).

## License

PointWise is licensed under the [GNU Affero General Public License v3.0](LICENSE). You may use, change and share it. If you run a changed version as a service for others, you must offer them its source code. The name and logo are covered by [TRADEMARKS.md](TRADEMARKS.md).
