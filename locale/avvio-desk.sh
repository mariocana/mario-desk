#!/bin/sh
# Avvio del desk in locale: l'hash della password del desk per basic_auth, e l'intestazione Basic per
# passare dal mario-desk di Railway (GEX). Le password in chiaro non restano nell'ambiente di Caddy.
set -e
[ -n "$DESK_PASSWORD" ] || { echo "manca DESK_PASSWORD" >&2; exit 1; }
[ -n "$GEX_PASSWORD" ] || { echo "manca GEX_PASSWORD (la password del mario-desk di Railway)" >&2; exit 1; }
DESK_HASH="$(caddy hash-password --plaintext "$DESK_PASSWORD")"
GEX_BASIC="$(printf 'mario:%s' "$GEX_PASSWORD" | base64 | tr -d '\n')"
export DESK_HASH GEX_BASIC
unset DESK_PASSWORD GEX_PASSWORD
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
