# mario-desk

Il frontend unico del laboratorio: una pagina, le schede in alto, una password.
I backend stanno nei loro repo e non hanno una pagina pubblica loro.

| scheda | servizio | percorso |
|---|---|---|
| Dati | datalake (tabelle, grafici, workflow) | `/api/*` |
| COT, Equity | i desk di datalake | `/cot/`, `/equity/` |
| GEX | cboe-gex (livelli, live, storico, contesto) | `/gex/` |

## Com'è fatto

- `web/`: la shell React (Vite). Chiede a datalake `/api/apps` quali desk ci sono, aggiunge GEX e tiene
  montata ogni scheda una volta aperta.
- `Caddyfile`: online è l'unico servizio esposto. Chiede la password (utente `mario`), serve la shell e
  inoltra a datalake e cboe-gex sulla rete privata di Railway. A cboe-gex aggiunge da solo la sua
  password, così il browser ne chiede una sola.
- `Dockerfile`: compila `web/` con Node, poi Caddy 2.8 serve `dist/`.

## In locale

```bash
./avvia.sh          # datalake 8000, cboe-gex 8002, shell http://127.0.0.1:5173
```

In locale non c'è password e la raccolta e gli scatti automatici sono spenti (li fanno i servizi online).

## Su Railway

Tre servizi nello stesso progetto:

| servizio | dominio pubblico | variabili |
|---|---|---|
| mario-desk | sì | `DESK_HASH`, `GEX_BASIC`, `DATALAKE_UPSTREAM`, `GEX_UPSTREAM` |
| datalake | no | volume su `/data`, `PORT=8080`, `ANTHROPIC_API_KEY` (note AI del COT) |
| cboe-gex | facoltativo (per DeepCharts) | quelle che ha già, più `PORT=8080` |

`DESK_HASH` e `GEX_BASIC` si calcolano in locale, senza scrivere le password da nessuna parte:

```bash
uv run --no-project --with bcrypt python hash_password.py
```

`DATALAKE_UPSTREAM` e `GEX_UPSTREAM` valgono di default `http://datalake.railway.internal:8080` e
`http://cboe-gex.railway.internal:8080`: vanno cambiati solo se i servizi si chiamano diversamente.
