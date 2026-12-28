# Security policy

## Report a vulnerability

Please report it privately, not in a public issue. On this repository's page, open **Security**, then **Report a vulnerability**.

Include:

- what an attacker could do;
- the steps to reproduce it, on a test install with made-up data;
- the version: the output of `git rev-parse --short HEAD` in the install folder.

**Never include real card numbers, statements, balances, passwords or tokens**, including your own.

PointWise is a small project, so response times aren't guaranteed. You will be told whether the report was accepted, and credited in the release notes if you'd like to be. Please allow time for a fix before publishing details.

## Supported versions

Only the current `main` branch gets security fixes. [Updating](docs/guides/03-automated-deployment.md) takes one command and makes a backup first.

## What to test

In scope: the web app and API, LoyaltySync and BenefitSync, the browser extensions, PointWise Sync, and the install and update scripts.

Out of scope:

- the development stack (`docker-compose.yml`, `start.sh`), which has published passwords and open ports on purpose;
- a server somebody else runs, unless they agreed to your test;
- the websites of banks and loyalty programs;
- denial of service by sheer volume.

## How PointWise is protected

See the [security overview](docs/security/overview.md) and the [threat model](docs/security/threat-model.md), which list the known open weaknesses too.
