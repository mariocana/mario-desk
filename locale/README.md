# Il laboratorio in locale, con Docker Compose

Un comando tira su tutto, tranne cboe-gex, che resta su Railway:

| Servizio | Cosa | Porta sul Mac |
|---|---|---|
| `desk` | mario-desk: la UI e il proxy (Caddy), con la password | `127.0.0.1:8080` |
| `datalake` | dati, raccolta, COT ed Equity, i CSV di MultiCharts | (solo interno) |
| `lab` | il Lab (`backtest-engine`): registro, pipeline, run del motore, giudici | `127.0.0.1:8010` |
| `postgres` | il DB del Lab | `127.0.0.1:5432` |
| GEX | **resta su Railway**: il desk locale chiama cboe-gex sul suo dominio pubblico (`GEX_REMOTO`), con il suo token (`GEX_TOKEN`) | — |

## Cosa serve

Un runtime Docker sul Mac: Docker Desktop oppure OrbStack, più leggero. Sul Mac oggi non c'è.

## Primo avvio

```bash
cd mario-desk/locale
cp .env.esempio .env           # riempi password, token, GEX_REMOTO e GEX_TOKEN
docker compose up -d --build
```

Poi apri http://127.0.0.1:8080 (utente `mario`, la `DESK_PASSWORD` del `.env`).

Il Lab parte vuoto. Per importare le due catene del registro e seminare le impostazioni, una volta sola, dal Mac:

```bash
cd backtest-engine
export DATABASE_URL=postgresql://lab:<PG_PASSWORD>@127.0.0.1:5432/lab
uv run python -m lab.importa registro ../research-engine/registro/trials.jsonl
uv run python -m lab.importa prova    ../research-engine/registro/prova_impianto.jsonl
uv run python -m lab.semina
```

Gli agenti locali (`/ricerca`, `/lab`) usano `LAB_URL=http://127.0.0.1:8010` con il loro token.

## Ogni giorno

```bash
docker compose up -d              # se il Mac si è riavviato (i servizi hanno restart: unless-stopped)
docker compose logs -f lab        # i log di un servizio
docker compose up -d --build lab  # dopo un git pull di backtest-engine
docker compose down               # ferma tutto; i dati restano nei volumi (pg, datalake, lab)
```

## Cosa cambia rispetto a Railway

- **I CSV di MultiCharts** si caricano dalla scheda Raccolta del desk locale (`127.0.0.1:8080`), come oggi da quella
  di Railway. Il Lab li prende da datalake sulla rete del compose.
- **La raccolta è sempre a mano**: il Mac non è sempre acceso, quindi il compose spegne il pianificatore di
  datalake (`DATALAKE_SCHEDULER: "0"`). Nella scheda Raccolta si sceglie lo stesso, per ogni fonte, se parte da
  sola, in che giorni e a che ora: si salva nel volume di datalake e vale dove il pianificatore è acceso. Qui ogni
  fonte parte dal bottone AVVIA.
- **I dati già raccolti su Railway** (volume di datalake) non vengono copiati: il volume locale parte vuoto, e al
  primo avvio non parte niente da solo. Lo storico che le fonti non danno più va copiato a mano dal volume di Railway.
- **GEX dipende da Railway:** cboe-gex su Railway ha un dominio pubblico protetto da `GEX_TOKEN` (nelle sue
  Variables, e lo stesso valore nel `.env`). `GEX_REMOTO` e `GEX_TOKEN` sono facoltative: se le lasci vuote, la
  scheda GEX risponde "non configurato" e tutto il resto funziona.
- **`/lab/*`** del desk locale va al Lab con il token di Mario: chi ha la password del desk è Mario. È quello che
  usa la scheda **LAB** della UI.

`../avvia.sh` resta per lo sviluppo della UI (Vite con ricarica a caldo, servizi lanciati a mano).
