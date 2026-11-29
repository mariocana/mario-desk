// Client dell'API JSON di cboe-gex (cboe-gex/api.py), raggiunta dal proxy di mario-desk sotto /gex/.
// Tutti i prezzi arrivano già in prezzi del future (ES): strike SPX + offset dello scatto.

const BASE = "/gex/api";

export interface Slot {
  ora_ny: string;
  nome: string;
  indice: string;
  esito: string;
  file: string | null;
  errore: string | null;
  tentativi: number | null;
}

export interface GexStato {
  problema: string | null;
  avvisi: string[];
  sola_lettura: boolean;
  slot: Slot[];
  prossimo: string;
  live: { acceso: boolean; ogni_s: number; refresh_s: number; inizio: string; fine: string; attivo: boolean };
}

export interface Gamba {
  nome: string;
  lato: string;
  tipo: string;
  q: number;
  strike: number;
  prezzo_future: number;
  prezzo: number;
  iv: number;
}

export interface Struttura {
  gambe: Gamba[];
  pareggi: { prezzo: number; distanza: number; da: string }[];
  credito: number;
  saltate: string[];
  curva: [number, number, number][];      // [prezzo future, P&L a scadenza, P&L adesso]
  gamma_max: number;
  distanze: number[];
  gambe_es: Record<string, number>;
}

export interface Analisi {
  prezzo: number;
  spot: number;
  vivo: boolean;
  offset: number;
  nota_offset: string;
  senza_offset: boolean;
  regime: string;
  dist: number;
  alta: boolean;
  scadenza: string;
  ts_roma: string;
  scadenze: string[];
  profilo: { prezzo: number; netto: number; tag: string[] }[];
  livelli: { prezzo: number; nome: string }[];
  deepcharts: string | null;
  struttura: Struttura | null;
  errore_struttura: string | null;
}

export interface Livelli {
  indice: string;
  future: string;
  distanze: number[];
  files: { nome: string; etichetta: string }[];
  f: string | null;
  avvisi: string[];
  an: Analisi | null;
}

export interface RigaLive {
  ts_utc: string;
  ora_roma: string;
  ora_ny: string;
  instabile: boolean;
  spot_indice: number;
  offset: number;
  regime: string;
  straddle: number | null;
  spot: number;
  flip: number | null;
  gamma_max: number | null;
  put_max: number | null;
  c1: number | null;
  p1: number | null;
}

export interface Live {
  giorni: string[];
  giorno: string | null;
  oggi: boolean;
  righe: RigaLive[];
  novita: string[];
  prima: RigaLive | null;
  minuti_prima?: number;
  confronto: { prezzo: number; adesso: number | null; prima: number | null; tag: string[] }[];
  spot_confronto?: number;
  fascia: { basso: number; alto: number; straddle: number } | null;
}

export interface LiveReplay {
  ts_utc: string;
  ora_ny: string;
  spot: number;
  offset: number | null;
  regime: string;
  flip: number | null;
  gamma_max: number | null;
  put_max: number | null;
  c1: number | null;
  c2: number | null;
  c3: number | null;
  p1: number | null;
  p2: number | null;
  p3: number | null;
  straddle: number | null;
}

export interface Replay {
  giorni: string[];
  giorno: string | null;
  diff_roma_min?: number;
  avviso: string | null;
  live: LiveReplay[];
  barre: [string, number, number, number, number][];
}

export interface Storico {
  colonne: string[];
  righe: Record<string, string | number | null>[];
}

export interface Contesto {
  generato: string;
  sessione: string;
  chiusura_vol: string | null;
  vol: Record<string, number | null>;
  avvisi: string[];
  es: { iv: number | null; iv_pct: number | null; chiusura_spx: number | null; data_chiusura: string | null;
        em: number | null; em_0dte: number | null };
  regime: { vol_regime: string | null; iv_pct: number | null; trend20: string | null; quadrante: string | null;
            term_9d: number | null; term_3m: number | null; gex: number | null; dix: number | null;
            data_gex: string | null; gex_pct: number | null; gex_regime: string | null; gex_basso: boolean };
  em_0dte: { ts_utc: string; em_pct: number; minuti_alla_chiusura: number; pre_apertura: number } | null;
  stats_stucchi: { tocca_1: number; oltre_2: number; chiude_entro_2: number };
}

async function chiama<T>(path: string, params: Record<string, string | undefined> = {}, method = "GET"): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const url = `${BASE}/${path}${qs.toString() ? `?${qs}` : ""}`;
  const res = await fetch(url, { method });
  const corpo = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(corpo.errore ?? `${res.status} ${res.statusText}`);
  return corpo as T;
}

export const gex = {
  stato: () => chiama<GexStato>("stato"),
  livelli: (p: Record<string, string | undefined>) => chiama<Livelli>("livelli", p),
  scatta: () => chiama<{ file: string }>("scatta", { i: "SPX" }, "POST"),
  storico: () => chiama<Storico>("storico"),
  contesto: () => chiama<Contesto>("contesto"),
  live: (d?: string) => chiama<Live>("live", { d }),
  replay: (d?: string) => chiama<Replay>("replay", { d }),
};

// numeri all'italiana: 7.851,25
export const num = (x: number | null | undefined, d = 2) =>
  x === null || x === undefined ? "–" : x.toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (x: number | null | undefined, d = 0) => (x === null || x === undefined ? "–" : `${num(x * 100, d)}%`);
export const segno = (x: number, d = 2) => `${x >= 0 ? "+" : ""}${num(x, d)}`;
export const oraRoma = (iso: string) =>
  new Date(iso).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
const GIORNI = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
export const giorno = (d: string) => {
  const t = new Date(`${d}T12:00:00`);
  return `${GIORNI[t.getDay()]} ${t.toLocaleDateString("it-IT")}`;
};
export const COLORI = { pos: "#4caf50", neg: "#d76ad0", flip: "#f0c040", prezzo: "#5aa9e6", griglia: "#26262b", testo: "#71717a" };
