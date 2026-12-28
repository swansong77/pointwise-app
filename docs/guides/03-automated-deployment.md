# Guide 3: Automate deployment to your own server

Guide 2 installed PointWise. This guide makes **updates, backups and recovery happen without you remembering to do them**, and tells you how to undo an update that goes wrong.

You will pick one way of updating, then add backups, a restore test and a little monitoring.

## How an update works

Every update, whichever way it starts, runs the same script, `deploy/deploy.sh`:

```
1. take a lock                    two updates never run at once
2. encrypted backup               copied to ./backups  (a failed backup stops the update; nothing is changed)
3. remember the running images    so they can be put back
4. get the new code               git pull  (or pull ready-made images with --registry)
5. build or pull the images
6. restart                        the API applies database migrations as it starts
7. wait until every service is healthy and the web address answers
8. if anything fails              put the old images back, say where the backup is, exit with an error
```

Everything is appended to `deploy.log` in the project folder. Before switching files, `scripts/promote-to-prod.sh` also runs `deploy/check-env.sh` on the server against the new release's `deploy/production.env.example` (verifying `PW_PUBLIC_URL`, required secrets, hybrid TLS certs, and active `BILLING_PROVIDER` keys when set to `stripe` or `lemonsqueezy`).

**What rollback does and does not cover.** It puts the previous program back. It does not undo database migrations that already ran. Migrations rarely remove anything, so the previous program often runs on the newer database, but don't count on it: `deploy.sh` warns before an update that drops a table or column. `bash deploy.sh --dry-run` runs the same check without deploying. If the old program does not run, restore the backup the update took first (see "Rolling back" below).

## Choose how updates start

| | A. The server checks by itself | B. GitHub deploys | C. You send it |
|---|---|---|---|
| How | a timer runs `deploy.sh --if-changed` every 10 minutes | GitHub Actions tests, builds the images and tells the server to deploy | you run `scripts/promote-to-prod.sh` on your computer |
| The server's folder | a git checkout | a git checkout | a copy of the files, with no git |
| Server needs | to read the repository | to read the repository, and an SSH key for GitHub | your SSH key |
| Build happens | on the server | on GitHub | on the server |
| Tests before deploy | no | yes: a red test stops it | yes, on your computer |
| Goes live | whatever reaches `main` | whatever reaches `main`, after an approval if you ask for one | only when you run it |
| Best for | one server, simplest | a small server, or several people | a server you moved PointWise to, or full control |

**Not sure which you have?** On the server, in PointWise's folder, run `ls -d .git`. If it prints `.git`, the folder is a checkout: use A or B. If it says there's no such file, it's a copy: use C. A server set up with `deploy/migrate.sh` is a copy.

All three use the same script, so you can change your mind later.

---

## Option A: the server checks for new code (systemd timer)

### A1. Let the server read the repository

The checkout from Guide 2 must be able to run `git pull` without asking for a password.

**Public repository:** nothing to do.

**Private repository:** add a *deploy key*, an SSH key that lets one machine read one repository.

1. On the server, make the key and print its public half:

   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/pointwise_deploy -N ""
   cat ~/.ssh/pointwise_deploy.pub
   ```

2. On GitHub, open the repository, then **Settings**, **Deploy keys**, **Add deploy key**. Paste the line that was printed. Leave **Allow write access** off.
3. On the server, use it for this folder only:

   ```bash
   cd ~/pointwise
   git remote set-url origin git@github.com:YOU/REPOSITORY.git
   git config core.sshCommand "ssh -i ~/.ssh/pointwise_deploy -o IdentitiesOnly=yes"
   git fetch                     # must finish without asking for anything
   ```

   The first time, SSH shows GitHub's fingerprint. Compare it with [the ones GitHub publishes](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints) before you type yes.

Anyone who has the file without `.pub` can read the whole repository, including its history. If the server is lost or replaced, delete the key on the same GitHub page.

Check the branch follows the remote: `git status -sb` shows `main...origin/main`. If not: `git branch --set-upstream-to=origin/main`.

### A2. Try it by hand

```bash
cd ~/pointwise
bash deploy/deploy.sh --if-changed
```

With nothing new it prints `No new commits; nothing to deploy.` and stops. To see a real run, use `bash deploy/deploy.sh`.

### A3. Install the timers

On Linux:

```bash
sudo bash deploy/systemd/install-timers.sh
systemctl list-timers 'pointwise-*'
```

On a Mac, run `bash deploy/launchd/install-agents.sh` instead, without sudo ([Guide 4](04-mac.md) has the details). In a copied folder, both install only the backup.

This installs two timers: **deploy** (every 10 minutes, only does work when there are new commits) and **backup** (every night at 03:30, copies a fresh encrypted backup into `./backups`).

Watch it work:

```bash
journalctl -u pointwise-deploy.service -n 50 --no-pager
tail -n 50 ~/pointwise/deploy.log
```

To remove them: `sudo bash deploy/systemd/install-timers.sh --remove`.

### A4. Decide what "new code" means

The timer deploys whatever lands on `main`, or on the branch named by `PW_DEPLOY_BRANCH` in `.env`. A commit that did not come up healthy is not tried again until a newer one arrives. To keep a gate between your work and the server, develop on other branches and merge to `main` only when it is ready. If you would rather approve each update by hand, skip the timer and run `bash deploy/deploy.sh` yourself.

---

## Option B: GitHub Actions deploys after tests pass

The workflow is already in the repository: `.github/workflows/deploy.yml`. On every push it checks the code. It builds images and deploys only after you turn that on in B3.

The server's folder must be a git checkout that can fetch by itself (A1). If it's a copy, use option C.

### B1. Make a key only for deploying

On your own computer:

```bash
ssh-keygen -t ed25519 -f deploy_key -N ""
ssh-copy-id -i deploy_key.pub YOU@your-server        # or append deploy_key.pub to ~/.ssh/authorized_keys on the server
ssh-keyscan -t ed25519 your-server                   # keep this output for the next step
```

This isn't the deploy key from A1. That one lets the server read the repository. This one lets GitHub sign in to the server, so anyone holding it can too: use it for this only, store it only as a GitHub secret, and delete the local copy when done.

### B2. Add the secrets

In the repository: **Settings**, **Environments**, **New environment**, named `production`. Add these as **environment secrets**, so that other branches can't use them:

| Secret | Value |
|---|---|
| `DEPLOY_HOST` | the server's name or address. GitHub must be able to reach it |
| `DEPLOY_USER` | the user that owns the checkout (not root) |
| `DEPLOY_SSH_KEY` | the contents of `deploy_key` |
| `DEPLOY_KNOWN_HOSTS` | the `ssh-keyscan` output |
| `DEPLOY_PATH` | e.g. `/home/you/pointwise` |
| `GHCR_PULL_TOKEN` | private images only: a token with `read:packages`, so the server may pull them |

A server at home that isn't reachable from the internet can't use this option. Use A or C.

### B3. Turn it on

**Settings**, **Secrets and variables**, **Actions**, **Variables**, **New repository variable**: `DEPLOY_ENABLED` with the value `true`. Delete it to turn deploying off again.

A push to `main` now checks the code, builds and publishes the four images, tagged with the environment and commit, then signs in to the server and runs `deploy.sh --registry` with those images. To deploy by hand, open **Actions**, **Branch Deploy**, **Run workflow**.

Recommended: under **Environments**, **production**, add yourself as a required reviewer. Every deploy then waits for your click.

`develop`, `pointwise-v2` and `feature/*` go to environments of their own (`staging`, `preview-…`), each with its own secrets and server folder. Without those secrets their deploy step fails and changes nothing. See [branches and environments](../architecture/deployment-framework.md).

### B4. Remember what it does to the server's checkout

The workflow checks out the exact commit there, so keep your own edits to tracked files out of the server checkout. `.env`, `backups/` and `deploy.log` are not tracked and are safe.

---

## Option C: you send updates from your computer

For a server whose folder is a copy, and for anyone who wants to decide when an update goes live. The server needs no access to GitHub.

You need this repository on your computer, and an SSH key the server accepts. Once, mark the folder as production:

```bash
bash scripts/server-clean-and-prep.sh --to you@server --dir /opt/pointwise          # shows what it would do
bash scripts/server-clean-and-prep.sh --to you@server --dir /opt/pointwise --apply
```

Then, for each update:

```bash
git checkout main && git pull --ff-only
bash scripts/promote-to-prod.sh --to you@server --dir /opt/pointwise
#   or: make promote TO=you@server ARGS="--dir /opt/pointwise"
```

`--dir` is where PointWise is on the server. Leave it out only when that is `/opt/pointwise`.

It tests the code on your computer, shows which commits will be sent, and asks. Then it copies the code, checks the server's settings against it, and runs the server's own `deploy.sh`: backup, build, restart, health checks and automatic rollback. Files that were deleted or moved in the repository disappear from their old place on the server. `.env`, `backups/` and certificates are never touched. [Guide 9](09-home-server.md) describes each step.

**It stops if you have uncommitted changes**, because the tests would not match what is sent. Commit or stash them first.

For nightly backup copies, run `bash deploy/launchd/install-agents.sh --backup-only` on a Mac server, or `sudo bash deploy/systemd/install-timers.sh --backup-only` on Linux.

---

## Backups you can rely on

There are three layers. Use all of them.

| Layer | What | Where it lives |
|---|---|---|
| 1. Nightly, inside Docker | the app makes an encrypted backup every night when `BACKUP_PASSPHRASE` is set; the newest `BACKUP_KEEP` (14) are kept | the `pointwise-prod_pointwise-backups` volume, on this server |
| 2. Copies in `./backups` | `deploy.sh` (before each update) and `deploy/backup.sh` (the timer, nightly) copy a file out of Docker | the project folder, on this server |
| 3. Off the server | `deploy/offsite.sh` copies `./backups` somewhere else after every backup | another machine, a cloud drive or a disk |

**Layers 1 and 2 die with the server.** Layer 3 is the one that saves you from a failed disk, a deleted server or a ransomware incident.

Set up layer 3:

```bash
cp deploy/examples/offsite.sh.example deploy/offsite.sh
nano deploy/offsite.sh            # uncomment ONE of rsync-over-SSH, rclone, or a mounted disk
chmod +x deploy/offsite.sh
bash deploy/offsite.sh            # run it once by hand and confirm the files arrive
```

The timer runs it after every backup. Backups are encrypted with your passphrase, so a copy on a service you do not fully trust is still unreadable to it.

Also keep, off the server and apart from the backups: **`.env`** (it holds `TOKEN_ENC_KEY` and the secrets) and **the backup passphrase**. Without them a backup cannot be used.

### The restore test (do this once, and after major updates)

A backup you have never restored is a hope. Prove it works **without touching real data**, using a second, throwaway copy of the stack:

```bash
cd ~/pointwise
# 1. a latest backup
bash deploy/backup.sh

# 2. a scratch install on other ports, with its own database and its own settings file
export COMPOSE_PROJECT_NAME=pwscratch PW_ENV_FILE=/tmp/scratch.env
cp .env /tmp/scratch.env
sed -i 's#^PW_SITE_ADDRESS=.*#PW_SITE_ADDRESS=http://localhost#; s#^PW_PUBLIC_URL=.*#PW_PUBLIC_URL=http://localhost:18080#; s#^PW_HTTP_PORT=.*#PW_HTTP_PORT=18080#; s#^PW_HTTPS_PORT=.*#PW_HTTPS_PORT=18443#' /tmp/scratch.env
docker compose --env-file /tmp/scratch.env -f docker-compose.prod.yml -p pwscratch up -d --build
. deploy/lib.sh && wait_healthy backend 300

# 3. restore the real backup into the scratch copy
PW_YES=1 bash deploy/restore.sh "$(ls -t backups/*.pwbackup | head -1)"

# 4. look at it: sign in at http://localhost:18080 (from the server, or through an SSH tunnel: ssh -L 18080:localhost:18080 you@server)

# 5. throw the scratch copy away
docker compose --env-file /tmp/scratch.env -f docker-compose.prod.yml -p pwscratch down -v
rm /tmp/scratch.env; unset COMPOSE_PROJECT_NAME PW_ENV_FILE
```

The restore prints `OK` for every check ("every reference points at a row", "secrets decrypt with this key", "an administrator exists") and ends with `verified`. If a check fails, that backup is not good. Find out why now, not during an emergency.

## Rolling back

### The update did not come up

`deploy.sh` has already put the previous images back and told you. Check:

```bash
docker compose -p pointwise-prod ps
tail -n 80 deploy.log
```

Read what failed (`docker compose -p pointwise-prod logs --tail 80 backend`), fix it in the code, and deploy again.

### The update came up, but it is wrong

Go back to the previous commit and deploy that:

```bash
cd ~/pointwise
git log --oneline -5                      # find the last good commit (option C: see below)
git reset --hard <good commit>            # (option B: revert on main instead, so the pipeline redeploys)
bash deploy/deploy.sh --no-pull
```

With option C, run this on your computer instead: `bash scripts/promote-to-prod.sh --to you@server --dir <folder> --ref <good commit> --skip-checks`.

If the update had already changed the database, the script stops here: the older code does not know the newer tables. Restore the backup from before the update (next section), or add `--skip-migrate-check` when you know the older code works with them.

With option A the timer would redeploy the newer commit on its next check; to hold back, run `sudo systemctl stop pointwise-deploy.timer` until you are ready (`start` to resume), or `git revert` the bad commit on the branch.

### The old version refuses to start on the new database

This is rare. Restore the backup the update took before it ran (its path is in the failure message and in `deploy.log`):

```bash
bash deploy/restore.sh backups/pointwise-<timestamp>.pwbackup
```

Anything members entered after the update started is lost; the restore also makes its own safety backup first.

### Disaster: the server is gone

If the old machine still runs, do not restore by hand: `bash deploy/migrate.sh` moves everything to the new server ([Guide 8](08-server-migration.md)). The steps below are for when it is gone.


1. Build a new server (Guide 2, Part 1) and clone the repository.
2. Put your saved `.env` in the project folder (`chmod 600 .env`). Do **not** generate a new one: the same `TOKEN_ENC_KEY` and `JWT_*` values keep stored logins readable and members signed in.
3. `bash deploy/deploy.sh --no-pull --skip-backup` (builds and starts an empty stack).
4. Copy the latest backup from your off-site copy into `backups/` and run `bash deploy/restore.sh backups/<file>`.
5. Point the DNS name at the new server (`docs/guides/migration-runbook.md` lists everything that depends on the address).

## Keeping an eye on it

**Is it up?** Use a free uptime checker (UptimeRobot, Healthchecks.io, or a script on another machine) to request `https://your-address/login` every few minutes and e-mail you on failure.

**Is the deploy timer healthy?** Check `systemctl status pointwise-deploy.service` and `journalctl -u pointwise-deploy.service -n 20`. A line `fail` or `warn` there or in `deploy.log` needs a look.

**Is it running out of room?** Each deploy leaves old images, and backups accumulate.

```bash
df -h /                         # disk use
docker system df                # what Docker holds
docker image prune -a -f        # remove images no container uses (safe; the next build re-creates what it needs)
ls -lh ~/pointwise/backups | tail    # BACKUP_KEEP controls how many stay
```

**Operating system updates.** Turn on unattended security updates (Ubuntu and Debian: `sudo apt install unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades`). Reboot after kernel updates; the stack restarts itself.

**Certificates.** Caddy renews them itself. If HTTPS ever shows a warning, `docker compose -p pointwise-prod logs caddy` says why (usually DNS or a blocked port 80).

## A second PointWise: staging or a preview

One folder is one PointWise. A folder is production unless its `.env` says `PW_ENVIRONMENT=...`, and the scripts refuse to put anything else in it. To try a branch on the same server, give it a folder, settings, secrets and ports of its own:

```bash
git clone https://github.com/swansong77/pointwise-app.git ~/pointwise-preview && cd ~/pointwise-preview
git checkout feature/chase-ur
PW_ENVIRONMENT=preview-chase-ur PW_DEPLOY_BRANCH=feature/chase-ur \
  bash deploy/install.sh --private-address http://192.168.1.20:8081
bash deploy.sh          # later updates, in the same folder
```

It has its own Docker project (`pointwise-preview-chase-ur`), databases and image names. `backup.sh`, `restore.sh` and `make-admin.sh` work on the folder they are in; add `--target preview-chase-ur` first to stop if that is not the one you mean. Remove it with `docker compose -p pointwise-preview-chase-ur down -v` and delete the folder.

## Quick reference

| I want to… | Run |
|---|---|
| deploy default `main` now | in a checkout: `bash deploy.sh`. A copy: `bash scripts/promote-to-prod.sh --to you@server --dir <folder>`, from your computer |
| make this server follow another branch | put `PW_DEPLOY_BRANCH=pointwise-v2` in `.env`, then `bash deploy.sh` |
| put a branch that is not merged on production once | `bash deploy.sh feature/chase-ur --env prod --allow-unmerged` |
| try a branch beside production | see [A second PointWise](#a-second-pointwise-staging-or-a-preview) |
| check migration & env readiness without deploying | `bash deploy.sh --dry-run` |
| deploy without pulling new code (after editing `.env`) | `bash deploy/deploy.sh --no-pull` |
| deploy only if there is something new | `bash deploy/deploy.sh --if-changed` |
| deploy ready-made images | `PW_BACKEND_IMAGE=… PW_FRONTEND_IMAGE=… bash deploy/deploy.sh --registry` |
| back up now | `bash deploy/backup.sh` |
| restore | `bash deploy/restore.sh backups/<file>` (into this folder's PointWise; it says which) |
| add an administrator | `bash deploy/make-admin.sh someone@example.com` |
| see services | `docker compose -p pointwise-prod ps` |
| read logs | `docker compose -p pointwise-prod logs -f --tail 100 backend` |
| pause automatic updates | `sudo systemctl stop pointwise-deploy.timer`; on a Mac `launchctl bootout gui/$(id -u)/com.pointwise.deploy` |
| see what the last deploy did | `tail -n 80 deploy.log` |
