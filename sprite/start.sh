#!/bin/sh
# Runs on the Sprite. Finds its two connectors by host name and starts the shop. There are no keys here to find.
cd "$(dirname "$0")/.." || exit 1
gateway() { sprite-env connectors find "$1" 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const r=JSON.parse(s);if(r.match==="connected")console.log(r.connector.gateway_base_url)}catch{}})'; }
GITHUB_BASE=$(gateway api.github.com); MODEL_BASE=$(gateway generativelanguage.googleapis.com)
[ -n "$GITHUB_BASE" ] && export GITHUB_BASE; [ -n "$MODEL_BASE" ] && export MODEL_BASE
export DATA="${DATA:-$HOME/purl-data}" PORT=8080
exec node server.mjs
