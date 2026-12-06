// Client for datalake's FastAPI (datalake/src/datalake/dashboard/server.py), reached through
// mario-desk's proxy at the same origin (/api/...).

export type Layer = "bronze" | "silver" | "gold";

export interface TableInfo {
  layer: Layer;
  name: string;
  path: string;
  rows: number | null;
  last_update: string | null;
  symbols: string[];
}

export interface SchemaField {
  column: string;
  dtype: string;
  numeric: boolean;
}

export type Row = Record<string, unknown>;

export interface DataPage {
  columns: string[];
  rows: Row[];
  page: number;
  page_size: number;
  total: number;
}

export interface Series {
  x: string;
  columns: string[];
  symbols: string[];
  points: Row[];
  total?: number;
}

export interface Bounds {
  min: string | null;
  max: string | null;
}

export interface StatRow {
  column: string;
  dtype: string;
  count: number | null;
  null_percentage: number | null;
  min: unknown;
  max: unknown;
  avg: unknown;
  std: unknown;
  q25: unknown;
  q50: unknown;
  q75: unknown;
  approx_unique: number | null;
}

export interface WorkflowSource {
  type?: string;
  modes?: string[];
  docs?: string;
}

export interface WorkflowNode {
  source?: string;
  from?: string[];
  grain?: string;
  partition?: string[];
  transforms?: string[];
  notes?: string;
}

export interface Workflow {
  sources: Record<string, WorkflowSource>;
  bronze: Record<string, WorkflowNode>;
  silver: Record<string, WorkflowNode>;
  gold: Record<string, WorkflowNode>;
}

export interface DeskApp {
  key: string;
  label: string;
  path: string;
}

export interface Lavoro {
  id: string;
  nome: string;
  descrizione: string;
  gruppo: string;
  modi: string[];
  /** l'orario in vigore: scelto dalla scheda Raccolta, o quello di partenza del codice */
  orario: Orario;
  /** le impostazioni della fonte (strumenti, date...), modificabili dalla scheda */
  campi: Campo[];
  /** le variabili d'ambiente che servono, e se ci sono nelle Variables di datalake (mai il valore) */
  chiavi: { nome: string; presente: boolean }[];
  chiavi_mancanti: string[];
  in_corso: boolean;
  ultimo: { avviato: string; secondi: number; esito: "ok" | "errore"; origine: string; modo: string } | null;
}

export type ValoreCampo = string | number | boolean | string[];

export interface Campo {
  chiave: string;
  etichetta: string;
  /** numero = intero; data = AAAA-MM-GG; lista = testi liberi; scelta = alcune fra le opzioni */
  tipo: "testo" | "numero" | "data" | "lista" | "scelta" | "si_no";
  aiuto: string;
  opzioni: string[];
  predefinito: ValoreCampo;
  valore: ValoreCampo;
  /** diverso dal valore di partenza (salvato in DATA_ROOT/raccolta/impostazioni.json) */
  cambiato: boolean;
}

export interface Orario {
  automatico: boolean;
  giorni: number[];          // 0 = lunedì
  ora: string;               // "HH:MM", Europe/Rome
  modificato?: string | null;
}

export interface Raccolta {
  /** l'ordine dei gruppi nella scheda */
  gruppi: string[];
  lavori: Lavoro[];
  in_corso: { id: string; avviato: string } | null;
  /** false dove il pianificatore è spento (in locale): tutto parte dal bottone */
  pianificatore: boolean;
  multicharts: { nome: string; simbolo: string; recente: boolean; mb: number | null; caricato: string | null }[];
  /** le barre dal bridge su Railway (datalake/bridge.py) */
  bridge: BridgeDatalake;
}

export interface BridgeDatalake {
  configurato: boolean;
  file: Record<string, { sha256: string; byte: number; caricato_il: string; arrivato: string }>;
  /** storici riesportati arrivati dal bridge: aspettano «sostituisci» */
  da_sostituire: string[];
  ultimo: { ts: string; arrivati: string[]; saltati: string[]; lavoro: string | null } | null;
  errore: string | null;
}

async function send<T>(method: string, url: string, body?: BodyInit, headers?: HeadersInit): Promise<T> {
  const res = await fetch(url, { method, body, headers });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try { msg = (await res.json()).detail ?? msg; } catch { /* not json */ }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

type Params = Record<string, string | number | boolean | undefined | null>;

async function get<T>(path: string, params: Params = {}): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const url = qs.toString() ? `${path}?${qs}` : path;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${url}`);
  return (await res.json()) as T;
}

const tablePath = (layer: Layer, name: string) =>
  `/api/tables/${layer}/${name.split("/").map(encodeURIComponent).join("/")}`;

const csv = (xs?: string[]) => (xs && xs.length ? xs.join(",") : undefined);

export const api = {
  layers: () => get<{ layers: Layer[] }>("/api/layers"),

  apps: () => get<{ apps: DeskApp[] }>("/api/apps"),

  raccolta: () => get<Raccolta>("/api/raccolta"),
  raccoltaLog: (id: string) => get<{ in_corso: boolean; righe: string[] }>(`/api/raccolta/${id}/log`),
  raccoltaAvvia: (id: string, modo?: string) =>
    send<{ avviato: string }>("POST", `/api/raccolta/${id}${modo ? `?modo=${encodeURIComponent(modo)}` : ""}`),
  raccoltaOrario: (id: string, o: Omit<Orario, "modificato">) =>
    send<Orario>("PUT", `/api/raccolta/${id}/orario`, JSON.stringify(o), { "Content-Type": "application/json" }),
  raccoltaImpostazioni: (id: string, valori: Record<string, ValoreCampo>) =>
    send<Record<string, ValoreCampo>>("PUT", `/api/raccolta/${id}/impostazioni`, JSON.stringify({ valori }),
                                      { "Content-Type": "application/json" }),
  caricaMultiCharts: (f: File) =>
    send<{ nome: string; mb: number }>("PUT", `/api/raccolta/multicharts/file/${encodeURIComponent(f.name)}`, f),

  workflow: () => get<Workflow>("/api/workflow"),

  tables: (layer: Layer) => get<{ layer: Layer; tables: TableInfo[] }>(`/api/tables/${layer}`),

  schema: (layer: Layer, name: string) =>
    get<{ layer: Layer; name: string; schema: SchemaField[] }>(`${tablePath(layer, name)}/schema`),

  data: (
    layer: Layer,
    name: string,
    o: {
      symbols?: string[];
      page?: number;
      pageSize?: number;
      orderBy?: string;
      descending?: boolean;
      tsFrom?: string | null;
      tsTo?: string | null;
    } = {}
  ) =>
    get<DataPage>(`${tablePath(layer, name)}/data`, {
      symbols: csv(o.symbols),
      page: o.page,
      page_size: o.pageSize,
      order_by: o.orderBy,
      descending: o.descending,
      ts_from: o.tsFrom,
      ts_to: o.tsTo,
    }),

  series: (
    layer: Layer,
    name: string,
    o: {
      columns: string[];
      symbols?: string[];
      x?: string;
      maxPoints?: number;
      tsFrom?: string | null;
      tsTo?: string | null;
    }
  ) =>
    get<Series>(`${tablePath(layer, name)}/series`, {
      columns: csv(o.columns),
      symbols: csv(o.symbols),
      x: o.x,
      max_points: o.maxPoints,
      ts_from: o.tsFrom,
      ts_to: o.tsTo,
    }),

  bounds: (layer: Layer, name: string, symbol?: string | null) =>
    get<Bounds>(`${tablePath(layer, name)}/bounds`, { symbol: symbol ?? undefined }),

  stats: (
    layer: Layer,
    name: string,
    o: { symbols?: string[]; tsFrom?: string | null; tsTo?: string | null } = {}
  ) =>
    get<{ columns: string[]; stats: StatRow[] }>(`${tablePath(layer, name)}/stats`, {
      symbols: csv(o.symbols),
      ts_from: o.tsFrom,
      ts_to: o.tsTo,
    }),
};
