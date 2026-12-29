#!/usr/bin/env bash
# macOS: installs the update check (every 10 minutes) and nightly backup as launchd agents for the signed-in user.
# No sudo. They run while you are signed in, which Docker Desktop needs anyway.
#   bash deploy/launchd/install-agents.sh                 both
#   bash deploy/launchd/install-agents.sh --backup-only
#   bash deploy/launchd/install-agents.sh --tscert        only the weekly certificate renewal for hybrid access (deploy/hybrid.sh)
#   bash deploy/launchd/install-agents.sh --remove
set -euo pipefail
[ "$(uname -s)" = "Darwin" ] || { echo "This is for macOS. On Linux use deploy/systemd." >&2; exit 1; }
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AGENTS="$HOME/Library/LaunchAgents"
# not in the PointWise folder: launchd cannot start a job whose log or working folder is on an external drive
LOGS="$HOME/Library/Logs/PointWise"
LABELS="com.pointwise.deploy com.pointwise.backup"
[ "${1:-}" = "--backup-only" ] && LABELS="com.pointwise.backup"
[ "${1:-}" = "--tscert" ] && LABELS="com.pointwise.tscert"
if [ "${1:-}" = "--remove" ]; then
  for l in com.pointwise.deploy com.pointwise.backup com.pointwise.tscert; do
    launchctl bootout "gui/$(id -u)/$l" 2>/dev/null || true; rm -f "$AGENTS/$l.plist"
  done
  echo "Removed."; exit 0
fi
# the update check runs git; a folder that was copied here (migrate.sh, promote-to-prod.sh) has none, and it would fail every time
case " $LABELS " in *" com.pointwise.deploy "*)
  if [ ! -e "$DIR/.git" ]; then
    LABELS="$(printf '%s' "$LABELS" | sed 's/com.pointwise.deploy *//')"
    echo "$DIR is a copy, not a git checkout, so the update check is not installed (only the backup)."
    echo "Update it from your own computer: bash scripts/promote-to-prod.sh --to you@this-server --dir $DIR"
  fi ;;
esac
mkdir -p "$AGENTS" "$LOGS"
for l in $LABELS; do
  sed -e "s#@DIR@#$DIR#g" -e "s#@LOGS@#$LOGS#g" -e "s#@HOME@#$HOME#g" "$DIR/deploy/launchd/$l.plist" > "$AGENTS/$l.plist"
  plutil -lint "$AGENTS/$l.plist" >/dev/null
  launchctl bootout "gui/$(id -u)/$l" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$AGENTS/$l.plist"
  echo "Installed $l"
done
launchctl list | grep pointwise || true
echo "Their logs: $LOGS"
case "$DIR" in
  /Volumes/*)
    echo "PointWise is on an external drive, which macOS keeps from background jobs until you allow it, once, on this Mac:"
    echo "  System Settings, Privacy & Security, Full Disk Access, +, then Cmd+Shift+G, /bin/bash, Open, and switch it on."
    echo "Then try one: launchctl kickstart gui/$(id -u)/com.pointwise.backup, and read $LOGS/backup.log" ;;
esac
