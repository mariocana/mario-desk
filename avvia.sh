#!/bin/bash
# Mario Desk in locale: datalake su 8000, cboe-gex su 8002, la shell (Vite) su 5173 che fa da
# proxy come il Caddyfile online. Ctrl+C ferma tutto. Raccolta e scatti automatici spenti:
# online li fanno gia' i servizi su Railway.
#   ./avvia.sh            poi apri http://127.0.0.1:5173
LAB="$(cd "$(dirname "$0")/.." && pwd)"
trap 'kill 0' EXIT
(cd "$LAB/datalake" && DATALAKE_SCHEDULER=0 PORT=8000 exec poetry run python -m datalake.servizio) &
(cd "$LAB/cboe-gex" && GEX_SCHEDULER=0 PORT=8002 exec uv run --no-project --python 3.13 --with tzdata python app.py) &
cd "$LAB/mario-desk/web" && { [ -d node_modules ] || npm ci; } && npx vite --host 127.0.0.1
