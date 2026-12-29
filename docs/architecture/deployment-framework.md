# Branches, environments and deployment

How a branch becomes a running PointWise, and what stops the wrong one from reaching production. For the steps, see [Guide 3](../guides/03-automated-deployment.md).

## The rule

**One folder is one environment:** its code, settings file, Docker project, databases, ports and image names.

- A folder is production unless its settings say `PW_ENVIRONMENT=<name>`. The file `.pw-production` marks it for good.
- Production takes `main`, a commit already merged into `main`, or the branch its `.env` names in `PW_DEPLOY_BRANCH`. Anything else needs `--allow-unmerged`.
- A staging or preview deploy is refused in a production folder.

`deploy/tests/test-branch-safety.sh` and `test-branch-deploy.sh` hold these rules.

## Names

`deploy/lib.sh` derives every name from the branch:

| Branch | Environment | Docker project | Databases |
|---|---|---|---|
| `main` | `prod` | `pointwise-prod` | `pointwise`, `loyaltysync`, `benefitsync` |
| `develop` | `staging` | `pointwise-staging` | `pointwise_staging`, and so on |
| `pointwise-v2` | `preview-pointwise-v2` | `pointwise-preview-pointwise-v2` | `pointwise_preview_pointwise_v2`, and so on |
| `feature/<name>` | `preview-<name>` | `pointwise-preview-<name>` | `pointwise_preview_<name>`, and so on |

Other branch names, and names over 40 characters, get a checksum, so two branches never share an environment. Images are `pointwise/<service>:<environment>`, so building a preview can't replace what production restarts with.

`deploy.sh` picks the branch from the command line, then `DEPLOY_BRANCH`, then `PW_DEPLOY_BRANCH` in the settings file, then `main`.

## The scripts

| Script | Runs on | Does |
|---|---|---|
| `deploy/get.sh` | a new Linux server | installs Docker and Git, downloads PointWise, runs `install.sh` |
| `deploy/install.sh` | the server | writes `.env` with fresh secrets and starts PointWise |
| `deploy/deploy.sh` (or `deploy.sh`) | the server | updates: checks, backup, build, restart, health checks, rollback |
| `scripts/promote-to-prod.sh` | your computer | tests, copies the code to a production folder, runs its `deploy.sh` |
| `.github/workflows/deploy.yml` | GitHub | checks every push; builds and deploys only when the variable `DEPLOY_ENABLED` is `true` |
| `deploy/check-env.sh` | the server | stops on missing, short or example settings, and on live payment keys or production's secrets in another environment |
| `deploy/check-migrations.sh` | the server | stops when the database and the code don't fit |
| `deploy/backup.sh`, `deploy/restore.sh` | the server | encrypted backup, and restore into this folder's PointWise |
| `deploy/migrate.sh` | the old server | moves PointWise to a new one |
| `scripts/server-clean-and-prep.sh` | your computer | clears old test installs from a server and marks its production folder |
| `deploy/hybrid.sh`, `deploy/tailscale.sh` | the server | private HTTPS addresses |

`promote-to-prod.sh` and `migrate.sh` copy the repository without `archive/` and `docs/internal/` (`.gitattributes`).

## Database safety

The API applies its migrations when it starts, and each sync service applies its own. Before anything restarts, `check-migrations.sh` compares each database's record with the code and stops when:

- an earlier migration failed or didn't finish;
- the database has migrations this code doesn't know, as when going back to an older version or switching branches.

It warns when a waiting migration drops or empties a table or column.

## When an update fails

1. `deploy.sh` tags the running images of all four services before it builds.
2. If the build fails, what was running keeps running.
3. If the new version isn't healthy, the tagged images are started again. The commit isn't retried by the timer.
4. The database is not rolled back. If the old version can't use it, restore the backup taken in the same run. The script prints the command.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`, `develop`, `pointwise-v2` and `feature/**`: type checks, copy and documentation checks, unit tests, builds, integration tests with Postgres and Redis, a dependency audit, and the deploy scripts' branch and timer tests. The other script tests need Docker: `make test-deploy`.

## Which version runs

**Settings**, **Admin** shows the version, the commit, when it was built, when it started, the newest database change and the extension's version (`GET /admin/version`). The number is the one in `backend/package.json`. It is the same in `frontend/package.json` and is the newest numbered heading in the changelog, and a test compares the three. The commit and build time are put into the API's image by the build arguments `PW_COMMIT` and `PW_BUILT_AT`, which `deploy/lib.sh`, `scripts/promote-to-prod.sh`, `start.sh` and the deploy workflow set. An image built by hand without them says "Not recorded".

The web app's image needs Docker Compose 2.17 or later, for the named build context that brings the extension in.
