#!/bin/sh
# Run once on your own computer. Creates the Sprite, puts the shop on it, opens it to the public and sets the nightly knit.
# Usage: sh setup.sh [org] [sprite name]
set -e
REPO=https://github.com/mohitb30/purl-request.git; ORG=${1:-personal}; NAME=${2:-purl-request}
PATH="$HOME/.fly/bin:$PATH"; command -v fly >/dev/null || curl -fsSL https://fly.io/install.sh | sh
fly auth whoami >/dev/null 2>&1 || fly auth login
fly sprites list -o "$ORG" -q | grep -qx "$NAME" || fly sprites create "$NAME" -o "$ORG" --skip-console --idle-timeout 1m
fly sprites exec -o "$ORG" -s "$NAME" --timeout 3m -- sh -c "cd \$HOME && { [ -d purl-request ] && git -C purl-request pull -q --ff-only || git clone -q $REPO; } && node --version"
fly sprites services register -o "$ORG" "$NAME" http --port 8080 --restart always --cmd 'cd "${HOME:-/home/sprite}/purl-request" && exec sh sprite/start.sh'
fly sprites config update "$NAME" -o "$ORG" --url-auth public
fly sprites automations create -o "$ORG" "$NAME" nightly --cron '30 4 * * *' --timezone Europe/Berlin --exec --after sleep_if_woken --timeout 5m -- sh -c 'curl -fsS --retry 5 --retry-connrefused http://127.0.0.1:8080/api/nightly; sleep 90'
echo; echo "Purl Request is open at:"; fly sprites url -o "$ORG" "$NAME"
