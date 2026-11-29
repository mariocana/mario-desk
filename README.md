# mario-desk

Il frontend unico del laboratorio: una pagina, le schede in alto, una password.
I backend stanno nei loro repo e non hanno una pagina pubblica loro.

| scheda | servizio | percorso |
|---|---|---|
| Dati | datalake (tabelle, grafici, workflow) | `/api/*` |
| Raccolta | datalake: ogni fonte con il suo bottone, orario, esito e log; carica i CSV MultiCharts | `/api/raccolta` |
| COT, Equity | i desk di datalake (pagine loro, in un iframe) | `/cot/`, `/equity/` |
| GEX | cboe-gex: livelli, live, replay, storico, contesto, disegnati qui dalla sua API JSON | `/gex/api/*` |

## Com'è fatto

- `web/`: la shell React (Vite). Dati, Raccolta e GEX sono disegnate qui da JSON (`src/lib/api.ts`,
  `src/lib/gex.ts`); COT ed Equity sono ancora pagine di datalake, in un iframe.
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
| mario-desk | sì | `DESK_PASSWORD` (nuova, utente `mario`), `GEX_PASSWORD` (quella di cboe-gex) |
| datalake | no | volume su `/data`, `PORT=8080`, `ANTHROPIC_API_KEY` (note AI del COT) |
| cboe-gex | facoltativo (per DeepCharts) | quelle che ha già, più `PORT=8080` |

Le password si scrivono in chiaro solo nelle Variables di Railway: all'avvio `entrypoint.sh` ne
ricava l'hash per Caddy e l'header per cboe-gex.

`DATALAKE_UPSTREAM` e `GEX_UPSTREAM` valgono di default `http://datalake.railway.internal:8080` e
`http://cboe-gex.railway.internal:8080`: vanno cambiati solo se i servizi si chiamano diversamente.
