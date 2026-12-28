# Contributing to PointWise

Bug reports, layouts that were read wrong, corrections to card data and code are all welcome.

## Before you write code

For anything bigger than a small fix, open an issue first so we can agree on the approach. These rules shape the design, and a change that breaks one won't be merged:

1. **No real data in the repository.** No statements, screenshots, balances, card digits or names from a real account, in tests, documents or commit messages. Make them up.
2. **The main app never signs in to a bank or program.** Only LoyaltySync, BenefitSync and PointWise Sync do that, and only when a member asks.
3. **Never work around a site's protection.** If a site refuses automated access or shows a CAPTCHA, stop and tell the member.
4. **Personal data doesn't go to AI providers,** except the masked summary a member has agreed to.
5. **PointWise must work without any paid service.** Paid services can only be options.
6. **Facts about cards come from the issuer,** with a source. Don't copy another product's data.

The reasons are in the [decision log](docs/architecture/decisions.md).

## Set up

You need Docker and Node.js 22.

```bash
make setup     # checks your tools, writes local settings, installs packages, starts the database
make dev-api   # in one terminal
make dev-web   # in another
```

More in [Local development](docs/guides/01-local-development.md).

## Before you open a pull request

```bash
make check             # types, copied files, documentation, unit tests
make test-integration  # if you touched the API, sync or database
make test-deploy       # if you touched deploy/ or scripts/
```

- Add a test that fails without your change.
- After editing `sync-platform/`, run `make sync-copy`. After editing the Prisma schema, run `make prisma-sync`.
- Never edit a migration that has been merged. Add a new one.
- Update the documentation in the same pull request, and add a line to [CHANGELOG.md](CHANGELOG.md) if users will notice the change.
- Keep a pull request to one subject, and say in it what you tested and what you didn't.

## Fixing a sync recipe

Recipes describe how to read one program's page. You can only confirm one with your own account: `bash sync.sh test <CODE>`. See [recipes and PointWise Sync](docs/architecture/sync-recipes-and-runner.md). Share the recipe, never the page.

## License of your contribution

By contributing you agree that your work is licensed under the [MIT license](LICENSE), and you confirm that you have the right to submit it ([Developer Certificate of Origin](https://developercertificate.org/)). Add `Signed-off-by` with `git commit -s`.

Everyone taking part is expected to follow the [code of conduct](CODE_OF_CONDUCT.md).
