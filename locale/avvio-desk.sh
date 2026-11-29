#!/bin/sh
# Avvio del desk in locale: l'hash della password del desk per basic_auth, e il blocco di GEX (cboe-gex su
# Railway con il suo token, oppure "non configurato"). La password in chiaro non resta nell'ambiente di Caddy.
set -e
[ -n "$DESK_PASSWORD" ] || { echo "manca DESK_PASSWORD" >&2; exit 1; }
DESK_HASH="$(caddy hash-password --plaintext "$DESK_PASSWORD")"
export DESK_HASH
# GEX è facoltativo: con GEX_REMOTO e GEX_TOKEN si chiama cboe-gex su Railway (dominio pubblico, token),
# senza si risponde 503. Il prefisso /gex si toglie, come fa il Caddyfile di Railway.
if [ -n "$GEX_REMOTO" ] && [ -n "$GEX_TOKEN" ]; then
  cat > /tmp/gex.caddy <<'CADDY'
redir /gex /gex/ 308
handle_path /gex/* {
	reverse_proxy https://{$GEX_REMOTO} {
		header_up Host {upstream_hostport}
		header_up Authorization "Bearer {$GEX_TOKEN}"
	}
}
CADDY
  echo "GEX: cboe-gex su Railway ($GEX_REMOTO)"
else
  cat > /tmp/gex.caddy <<'CADDY'
redir /gex /gex/ 308
handle /gex/* {
	header Content-Type "application/json"
	respond `{"detail": "GEX non configurato in locale: metti GEX_REMOTO e GEX_TOKEN in mario-desk/locale/.env"}` 503
}
CADDY
  echo "GEX: non configurato (GEX_REMOTO e GEX_TOKEN vuote): la scheda GEX risponde 503"
fi
unset DESK_PASSWORD
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
