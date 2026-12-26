#!/bin/sh
# Runs on the Sprite. The shop finds its connectors itself (connectors.mjs). There are no keys here to find.
cd "$(dirname "$0")/.." || exit 1
export DATA="${DATA:-${HOME:-/home/sprite}/purl-data}" PORT=8080
exec node server.mjs
