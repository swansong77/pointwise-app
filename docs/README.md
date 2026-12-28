# PointWise documentation

## Using PointWise

- [Getting started with your household](guides/06-getting-started.md): cards, statements, points, alerts
- [On your phone](guides/07-phone-app.md): iPhone and Android, with notifications
- [Features](product/features.md) · [Plans](product/plans.md) · [Sync coverage](product/sync-coverage.md) · [FAQ](product/faq.md)

## Running a server

| Guide | For |
|---|---|
| [Install on your own server](guides/02-self-host-install.md) | a first install, with HTTPS or on a private network |
| [Home server](guides/09-home-server.md) | one private address at home and away, through Tailscale |
| [Updates, backups and recovery](guides/03-automated-deployment.md) | keeping it current without doing it by hand |
| [Backup and restore](guides/backup-restore.md) | what a backup holds, and how to use one |
| [Move to another server](guides/08-server-migration.md) · [checklist](guides/migration-runbook.md) | new hardware |
| [On a Mac](guides/04-mac.md) · [On a Windows PC](guides/05-windows.md) | without a Linux server |
| [Settings](environment-variables.md) | every environment variable |

## Trust

- [Security overview](security/overview.md) · [Threat model](security/threat-model.md) · [Sync services](security/sync-services.md)
- [Privacy and data handling](security/privacy.md)
- [Report a vulnerability](../SECURITY.md)

## The product

- [What PointWise is and who it's for](product/overview.md)
- [Requirements](product/requirements.md) · [Roadmap](product/roadmap.md) · [Changelog](../CHANGELOG.md)

## Working on the code

Start with [Contributing](../CONTRIBUTING.md), [Local development](guides/01-local-development.md) and the [architecture overview](architecture/overview.md).

| Area | Documents |
|---|---|
| Decisions | [decision log](architecture/decisions.md) |
| App | [web application](architecture/web-app.md) · [backend](architecture/backend.md) · [frontend](architecture/frontend.md) · [API](architecture/api.md) · [deployment](architecture/deployment-framework.md) |
| Syncing | [platform](architecture/sync-platform.md) · [orchestrator](architecture/sync-orchestrator.md) · [recipes and PointWise Sync](architecture/sync-recipes-and-runner.md) · [LoyaltySync](architecture/loyaltysync-architecture.md) ([connectors](architecture/loyaltysync-connector-sdk.md), [safety](architecture/loyaltysync-sync-safety.md)) · [BenefitSync](architecture/benefitsync-architecture.md) ([connectors](architecture/benefitsync-connector-sdk.md), [safety](architecture/benefitsync-safety.md)) |
| AI | [platform](architecture/ai-platform.md) · [design](architecture/ai-platform-architecture.md) · [evaluations](architecture/ai-evals.md) · [MCP server](architecture/mcp-architecture.md) · [MCP registry](architecture/mcp-registry.md) · [OpenClaw](architecture/openclaw-integration.md) |
| Cards and benefits | [5/24](architecture/features/chase-524-engine.md) · [next-card scoring](architecture/features/recommendation-scorer.md) · [benefits data](architecture/features/benefits-data-model.md) · [benefit matching](architecture/features/benefit-intelligence-architecture.md) · [benefit alerts](architecture/features/benefit-notification-system.md) · [rotating categories](architecture/features/rotating-categories.md) · [card data refresh](architecture/features/card-refresh-engine.md) · [offer history](architecture/features/card-offer-history.md) · [research agent](architecture/features/card-research-agent.md) · [verified listings](architecture/features/verified-listings.md) |
| Spending and offers | [spending](architecture/features/spend-tracking.md) · [automatic capture](architecture/features/auto-capture.md) · [offers](architecture/features/merchant-offer-platform.md) · [offer automation](architecture/features/offer-automation.md) · [cash-back sites](architecture/features/cashback-sites.md) |
| Loyalty and travel | [loyalty](architecture/features/loyalty-platform.md) · [automation](architecture/features/loyalty-automation-architecture.md) · [email imports](architecture/features/email-loyalty-imports.md) · [tracker spreadsheet](architecture/features/loyalty-tracker-spreadsheet.md) · [travel](architecture/features/travel-optimization.md) |
| Extensions | [Companion](architecture/features/pointwise-companion.md) · older: [cards](architecture/features/cards-extension.md), [loyalty](architecture/features/loyalty-extension.md) |
| Household and data | [household](architecture/features/household-management.md) · [spreadsheet import](architecture/features/excel-import-design.md) · [credit reports](architecture/features/credit-report-import.md) · [export and import](architecture/features/user-data-export.md) |
| Brand | [logo](architecture/features/logo.md) · [brand logos](architecture/features/brand-assets.md) |

Diagrams are in [`diagrams/`](../diagrams/README.md), and the OpenAPI file is [`api/openapi.json`](../api/openapi.json).

## Research

[`internal/`](internal/README.md) holds the research and reviews behind past decisions. They are not kept up to date.
