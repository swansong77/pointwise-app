#!/usr/bin/env bash
# Tests for deploy/launchd/install-agents.sh: what it installs in a git checkout, and in a folder that was copied to the server.
# launchctl, plutil and uname are stand-ins and HOME is a temporary folder, so nothing is installed on this machine.
#
#   bash deploy/tests/test-timers.sh
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
FAILS=0
check() { if eval "$2"; then printf ' \033[32mok\033[0m  %s\n' "$1"; else printf ' \033[31mFAIL\033[0m %s\n' "$1"; FAILS=$((FAILS + 1)); fi; }
mkdir -p "$TMP/bin" "$TMP/home"
for c in launchctl plutil; do printf '#!/bin/sh\nexit 0\n' > "$TMP/bin/$c"; done
printf '#!/bin/sh\necho Darwin\n' > "$TMP/bin/uname"; chmod +x "$TMP/bin/"*
run() { # folder [options]
  local dir=$1; shift; rm -rf "$TMP/home/Library"
  OUT="$(HOME="$TMP/home" PATH="$TMP/bin:$PATH" bash "$dir/deploy/launchd/install-agents.sh" "$@" 2>&1)"; RC=$?
  GOT="$(ls "$TMP/home/Library/LaunchAgents" 2>/dev/null | tr '\n' ' ')"
}
for d in checkout copy; do mkdir -p "$TMP/$d/deploy"; cp -R "$ROOT/deploy/launchd" "$TMP/$d/deploy/"; done
mkdir "$TMP/checkout/.git"

echo "A git checkout"
run "$TMP/checkout"
check "gets the update check and the backup" '[ "$RC" = 0 ] && [ "$GOT" = "com.pointwise.backup.plist com.pointwise.deploy.plist " ]'
check "the jobs run in this folder" 'grep -q "$TMP/checkout/deploy/deploy.sh" "$TMP/home/Library/LaunchAgents/com.pointwise.deploy.plist"'
check "logs and working folder are in the home folder, so an external drive can't block the start" '! grep -hE -A1 "StandardOutPath|StandardErrorPath|WorkingDirectory" "$TMP/home/Library/LaunchAgents/"*.plist | grep -q "$TMP/checkout"'
check "no placeholder is left" '! grep -q "@[A-Z]*@" "$TMP/home/Library/LaunchAgents/"*.plist'
echo "A copied folder"
run "$TMP/copy"
check "gets only the backup" '[ "$RC" = 0 ] && [ "$GOT" = "com.pointwise.backup.plist " ]'
check "and says how to update it" '[[ "$OUT" == *"promote-to-prod.sh"* ]]'
run "$TMP/copy" --tscert
check "the certificate renewal still installs" '[ "$RC" = 0 ] && [ "$GOT" = "com.pointwise.tscert.plist " ]'
run "$TMP/copy" --backup-only
check "--backup-only is unchanged" '[ "$RC" = 0 ] && [ "$GOT" = "com.pointwise.backup.plist " ]'

echo
if [ "$FAILS" -eq 0 ]; then echo "All tests passed."; else echo "$FAILS test(s) failed."; exit 1; fi
