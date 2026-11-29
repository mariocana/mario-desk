#!/bin/sh
# Avvio del container: dalle password in chiaro delle Variables di Railway ricava quello che
# chiede il Caddyfile (hash bcrypt per mario-desk, header Basic per cboe-gex), poi avvia Caddy.
set -e
if [ -z "$DESK_PASSWORD" ]; then
  echo "DESK_PASSWORD non impostata: mario-desk non parte senza password (Railway -> Variables)" >&2
  exit 1
fi
DESK_HASH="$(caddy hash-password --plaintext "$DESK_PASSWORD")"
GEX_BASIC="$(printf 'mario:%s' "${GEX_PASSWORD:-}" | base64 | tr -d '\n')"
export DESK_HASH GEX_BASIC
unset DESK_PASSWORD GEX_PASSWORD
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
