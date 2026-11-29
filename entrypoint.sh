#!/bin/sh
# Avvio del container: dalla password in chiaro delle Variables di Railway ricava l'hash bcrypt
# che chiede il Caddyfile, poi avvia Caddy.
set -e
if [ -z "$DESK_PASSWORD" ]; then
  echo "DESK_PASSWORD non impostata: mario-desk non parte senza password (Railway -> Variables)" >&2
  exit 1
fi
DESK_HASH="$(caddy hash-password --plaintext "$DESK_PASSWORD")"
export DESK_HASH
unset DESK_PASSWORD
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
