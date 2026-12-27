# mario-desk

Il frontend unico del laboratorio: una pagina, le schede in alto, una password.
I backend stanno nei loro repo e non hanno una pagina pubblica loro.

| scheda | servizio | percorso |
|---|---|---|
| Dati | datalake (tabelle, grafici, workflow) | `/api/*` |
| Raccolta | datalake: le fonti per gruppo (Book prop, Fondamentali, Forex & CFD, Crypto, Grano, Sistema), una scheda ciascuna con bottone, automatico sì/no con giorni e ora, chiavi presenti o mancanti, impostazioni (strumenti, date di partenza...), esito e log; in quella di MultiCharts il caricamento dei CSV | `/api/raccolta` |
| COT, Equity | i desk di datalake (pagine loro, in un iframe) | `/cot/`, `/equity/` |
| GEX | cboe-gex: livelli, live (con il contesto di sessione), replay, storico, disegnati qui dalla sua API JSON | `/gex/api/*` |
| Lab | il Lab (backtest-engine/lab), con i tab Strategie (costruzione: SPEC, codice, report, run, giudizi), Simulatore (stato per versione, prova d'ingresso, book, conti con il dal vivo della sentinella), Impostazioni (con le regole in vigore), Integrità | `/lab/api/*` |
| Settings (⚙ in alto a destra) | le utility del desk, una sezione ciascuna; per ora l'export del database del Lab (`pg_dump`, nella cartella del Mac `~/Documents/trading-lab-backup`) | `/lab/api/db/export` |

## Com'è fatto

- `web/`: la shell React (Vite). Dati, Raccolta e GEX sono disegnate qui da JSON (`src/lib/api.ts`,
  `src/lib/gex.ts`); COT ed Equity sono ancora pagine di datalake, in un iframe.
- `Caddyfile`: online è l'unico servizio esposto. Chiede la password (utente `mario`), serve la shell e
  inoltra a datalake e cboe-gex sulla rete privata di Railway. Loro non hanno password né dominio
  pubblico: l'unica porta d'ingresso è questa.
- `Dockerfile`: compila `web/` con Node, poi Caddy 2.8 serve `dist/`.

## Spie

In alto a destra, controllate ogni minuto mentre la pagina è aperta: **GEX** (feed CBOE e scatti di
oggi di cboe-gex), **RACCOLTA** (datalake raggiungibile, nessuna fonte con l'ultimo giro in errore) e
**BRIDGE** (il bridge VPS-Mac su Railway risponde, la sentinella sul VPS manda il diario, le barre di
MultiCharts arrivano a mercato aperto, il datalake le prende, nessuno storico aspetta «sostituisci»; grigia
se `BRIDGE_URL` e `BRIDGE_TOKEN_MAC` non sono nel `.env`).
Verde ok, rosso problema (il testo nel tooltip), grigio servizio giù. Con un problema il titolo della
scheda del browser comincia con ⚠. Non manda notifiche: quelle dei conti le manda su Telegram la sentinella
(`live-sentinel`, sul VPS).

## In locale

Tutto insieme con Docker Compose (datalake, Lab con Postgres, desk; GEX resta su Railway): vedi
[`locale/README.md`](locale/README.md). Lo script qui sotto resta per sviluppare la UI.

```bash
./avvia.sh          # datalake 8000, cboe-gex 8002, shell http://127.0.0.1:5173
```

In locale non c'è password e la raccolta e gli scatti automatici sono spenti (li fanno i servizi online).

## Su Railway

Tre servizi nello stesso progetto:

| servizio | dominio pubblico | variabili |
|---|---|---|
| mario-desk | sì | `DESK_PASSWORD` (utente `mario`), `LAB_TOKEN_MARIO`, `LAB_UPSTREAM` (default `http://lab.railway.internal:8080`) |
| datalake | no | volume su `/data`, `PORT=8080`, `ANTHROPIC_API_KEY` (note AI del COT) |
| cboe-gex | no | quelle che ha già, più `PORT=8080` (`GEX_PASSWORD` non serve più) |

La password si scrive in chiaro solo nelle Variables di Railway: all'avvio `entrypoint.sh` ne ricava
l'hash per Caddy.

`DATALAKE_UPSTREAM` e `GEX_UPSTREAM` valgono di default `http://datalake.railway.internal:8080` e
`http://cboe-gex.railway.internal:8080`: vanno cambiati solo se i servizi si chiamano diversamente.
