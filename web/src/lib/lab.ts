// Client dell'API del Lab (backtest-engine/lab/api.py), raggiunta dal proxy di mario-desk sotto /lab/:
// il proxy aggiunge il token di Mario (Caddyfile, e vite.config.ts in sviluppo). Chi ha la password del
// desk è Mario: vede tutto, numeri compresi.

const BASE = "/lab/api";

async function chiama<T>(metodo: string, percorso: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`${BASE}${percorso}`, {
    method: metodo,
    headers: corpo !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) {
    let msg = `${r.status} ${r.statusText}`;
    try {
      const d = (await r.json()).detail;
      const voce = (e: { loc?: unknown[]; msg?: string }) => `${(e.loc ?? []).join(".")}: ${e.msg ?? ""}`;
      msg = typeof d === "string" ? d
        : typeof d?.dettagli === "string" ? d.dettagli
        : Array.isArray(d?.dettagli) ? d.dettagli.map(voce).join("; ")
        : Array.isArray(d) ? d.map(voce).join("; ")
        : JSON.stringify(d);
    } catch { /* non json */ }
    throw new Error(msg);
  }
  return (await r.json()) as T;
}

const get = <T,>(p: string) => chiama<T>("GET", p);
const post = <T,>(p: string, corpo: unknown = {}) => chiama<T>("POST", p, corpo);

// Un'idea è quello che non è mai arrivato a una SPEC (nata, ipotesi, critica, misura): aperta o chiusa, è il
// lavoro di /ricerca. Dalla SPEC in poi è una strategia. Nel DB sono la stessa tabella: cambia solo la vista.
export const PASSI_IDEA = ["nata", "ipotesi", "critica", "misurata"];
export const eIdea = (s: { passo: string }) => PASSI_IDEA.includes(s.passo);

// Dal 02/12/2026 una strategia non ha uno stato di giudizio (niente VALIDATED, LIVE, verifiche): la costruzione
// finisce all'OOS e restano i fatti (il passo, uccisa, ferma) e i numeri. Dove gira lo dice il tab Simulatore.
export interface StatoStrategia {
  passo: string;
  // uccisa da Mario nel Lab, o al cimitero di lab.py (storico)
  uccisa: { passo: string; ts: string; da: "Lab" | "lab.py" } | null;
  verdetti: Record<string, string>;
  cimitero: string | null;
  repliche: Record<string, string>;
  ferma: string[];
  // fase 8: le strategie di lab.py importate (catena storico): stadi e verdetti sono di lab.py
  storico: { nome: string; stadi: Record<string, string>; origine: { file: string; commit: { ultimo: string } | null } } | null;
}

// I numeri di un report, dai suoi trade (lab/numeri.py): come il "representative run" del Lab Terminal
export interface Numeri {
  n: number; netto?: number; media?: number; pf?: number | null; win?: number; rr?: number | null; t?: number | null;
  max_dd?: number; giorno_peggiore?: number; trade_al_giorno?: number; dal?: string; al?: string;
  periodo_dal?: string; periodo_al?: string;        // il periodo che il report copre (lab/numeri.periodo)
  anni?: Record<string, number>; report_id?: number;
  migliori_tolti?: number; t_senza_migliori?: number | null; quota_netto_migliori?: number | null;
}

// Strategie e versioni (01/12/2026): una riga del Lab è una VERSIONE; la strategia è la radice della famiglia
// (madre). Gli input vengono dal report rappresentativo; nome, sessione e fuso dalla scheda della versione.
export interface Versione {
  strategia: string; strategia_titolo: string; nome: string;
  grafico: { simbolo: string | null; timeframe: string | null; sessione: string | null; fuso: string | null };
  input: Record<string, string>; input_da: string | null;
  scheda: { n: number; nome: string | null; sessione: string | null; fuso: string | null; nota: string | null; autore: string; creata_il: string } | null;
  versioni?: { slug: string; nome: string }[];        // solo nel dettaglio: le versioni della stessa strategia
}

// il book di una prop (impostazione `book`, una catena di versioni per prop dal 17/12/2026)
export interface Book { prop: string; deciso_il: string; attivo_dal: string | null; strategie: { slug: string; micro: number }[] }
// le prop di prop_eval con il loro book (GET /book) e il book di una prop con il t IS e OOS di ogni voce (GET /book/{prop})
export interface PropConBook { prop: string; nome: string; conto: number; book: { versione: number; strategie: number; micro: number } | null }
export interface VoceVistaBook {
  slug: string; titolo: string; micro: number;
  t_is: number | null; trade_is: number | null; sotto_is: boolean | null; nota_is: string | null;
  t_oos: number | null; trade_oos: number | null; sotto_oos: boolean | null; nota_oos: string | null;
}
export interface VistaBook {
  prop: string; nome: string; versione: number | null; corpo: Book | null; perimetro_versione: number | null;
  soglie: { t_min: number | null; oos_t_min: number | null }; strategie: VoceVistaBook[];
}
// il Paperlab (fase 8, 10/12/2026): genomi in paper sui giorni nuovi, solo Mario
export type StatoGenoma = "SEED" | "WATCH" | "CANDIDATE" | "RETIRED";
export interface MetricheGenoma { trade: number; vinti_pct: number | null; pf: number | null; netto: number; max_dd: number; llr: number; oggi: number; costo_micro?: number }
export interface Genoma {
  id: string; nome: string; mercato: string; tf: number; generazione: number; nato_il: string; origine: string; genitori: string[];
  stato: StatoGenoma; pinned: boolean; metriche: MetricheGenoma | null; aperti: unknown[]; proposta: number | null;
}
export interface PaperlabElenco {
  generazione: { n: number; per_giorno: string; il: string; autore: string } | null;
  giri: { mercato: string; al: string | null; esito: string; errore: string | null; il: string; dati_al: string | null; vecchio: boolean }[];
  oggi: number; netto: number; trade: number; genomi_provati: number; falsi_attesi: number;
  soglie: { sopra: number; sotto: number; trade_min: number; alfa: number; beta: number; effetto: number; popolazione: number };
  thread: { ts?: string; errore?: string | null; esito?: { giri?: EsitoThread[] } }; genomi: Genoma[];
}
export interface GenomaDettaglio {
  id: string; nome: string; mercato: string; tf: number; generazione: number; nato_il: string; regole: string; stato: StatoGenoma; al: string | null;
  metriche: MetricheGenoma | null; trade: { t_in: string; lato: number; p_in: number; t_out: string; p_out: number; nome_out: string; punti: number }[];
  segni: { id: number; tipo: string; nota: string | null; dati: Record<string, unknown>; autore: string; il: string }[];
}
// cosa ha fatto il thread del Lab all'ultimo controllo: un giro saltato o in errore non sempre resta scritto
export interface EsitoThread { mercato?: string; slug?: string | null; esito: string; motivo?: string | null }
export interface ThreadModello { ts?: string; errore?: string | null; esito?: EsitoThread[] }
// la panchina del modello in avanti (14/12/2026): le strategie con il Python fuori dal book, sui giorni nuovi
export interface Panchina {
  modello_id: number; slug: string; titolo: string; tipo: "book" | "panchina"; catena: Strategia["catena"]; mercato: string; dal: string; al: string | null; fino: string | null;
  esito: string | null; errore: string | null; aperti: number; costo_micro: number | null; ultimo_trade: string | null;
  props: string[];                                         // le prop che hanno la strategia nel book in vigore (tipo book)
  trade: number; vinti_pct: number | null; pf: number | null; netto: number; max_dd: number; oggi: number;
  confronto: ConfrontoAvanti | null;                       // in avanti contro il backtest: null se non ha un OOS
  replica: "ok" | "non registrata" | "non superata";       // il Python del motore rifà il report di MultiCharts?
  vecchio: boolean;                                        // i dati dovevano essere più avanti (weekend e feste compresi)
  cambiati?: TradeCambiato[];                              // i trade chiusi che un giro ha cambiato, dal più recente
}
export interface LatoCambiato { t_out: string; p_out: number; qta: number; punti: number }
export interface TradeCambiato {
  giro_id: number; il: string; t_in: string; lato: number; tipo: "uscita" | "riaperto" | "sparito" | "nuovo";
  prima: LatoCambiato | null; dopo: LatoCambiato | null;
  vecchio_difetto: boolean;                                // chiusura provvisoria del vecchio calcolo: non è un cambiamento
}
// il portafoglio live (fase 7, 09/12/2026): il conto personale, size piena e scalino di ogni versione
export interface PortafoglioLive { conto: number; deciso_il: string; attivo_dal: string | null; strategie: { slug: string; micro: number; scalino: number; deroga?: string }[] }

export interface Strategia extends StatoStrategia {
  slug: string;
  catena: "registro" | "prova" | "storico";
  titolo: string;
  porta: string | null;
  orizzonte: string | null;
  mercato: string | null;
  destinazione: string | null;
  madre: string | null;
  perimetro_versione: number | null;
  nata_il: string;
  numeri: Partial<Record<"s1" | "is" | "oos", Numeri>> | null;   // i report rappresentativi (null per l'agente)
  versione: Versione;
}

export interface VersioneDoc { versione: number; sha256: string; autore: string; creato_il: string }
export interface VersioneCodice extends Omit<VersioneDoc, "autore"> { nome_file: string; doc_tipo: string; doc_versione: number }
export interface ReportBreve { id: number; fase: string; fonte: string; spec_versione: number; nome_file: string; caricato_il: string; importato?: boolean; numeri?: Numeri }

export interface Evento { seq: number; ts: string; kind: string; catena: string; [k: string]: unknown }

export interface DettaglioStrategia extends Strategia {
  documenti: Record<string, VersioneDoc[]>;
  codice: Record<string, VersioneCodice[]>;
  report: ReportBreve[] | null;
  cronologia: Evento[];
}

export interface Documento { tipo: string; versione: number; testo: string; sha256: string; autore: string; creato_il: string; bloccata_il: string | null }
export interface Codice { linguaggio: string; versione: number; nome_file: string; testo: string; sha256: string; doc_tipo: string; doc_versione: number; motore: Record<string, unknown> | null; creato_il: string }

export interface Trade { n: number; lato: number; qta: number; t_in: string; p_in: number; t_out: string | null; p_out: number | null; profitto: number; run_up: number | null; drawdown: number | null; segnale_in: string | null; segnale_out: string | null }
export interface Report extends ReportBreve { slug: string; sha256: string; export_time: string; settings: Record<string, string>; n_trade: number; netto: number; pipeline_versione: number; trade?: Trade[] }

export interface Run {
  id: number; slug: string; tipo: string; codice_versione: number; parametri: Record<string, unknown>;
  impostazione: { tipo: string; versione: number }; autore: string; chiesta_il: string; stato: string;
  dal: string | null; al: string | null; motore_commit: string | null; metriche: Record<string, unknown> | null;
  report_ids: number[] | null; errore: string | null; durata_s: number | null; finita_il: string | null;
}

export interface Verdetto { id: number; fase: string; esito: string; nota: string | null; autore: string; creato_il: string }
export interface Giudizio {
  id: number; slug: string; fase: string; report_id: number; report_x10_id: number | null; spec_versione: number;
  pipeline_versione: number; pipeline_tipo: string; prop_eval_versione: number | null; opzioni: Record<string, unknown>; via: string | null;
  k: number | null; soglia_t: number | null; esito_script: string | null; metriche: Record<string, number | null>;
  prelim: [string, string][]; avvisi: string[]; output: string; giudici: Record<string, string>; autore: string; creato_il: string;
  verdetti: Verdetto[];
}

// il simulatore delle prop (lab/simulatore.py): la richiesta e il risultato di book_sim / funded_sim
export interface RigaSim {
  micro: number[]; net: number; t: number; dd: number; peggiore: number; iid: number; iid_lo: number; iid_hi: number;
  contiguo: number; edge0: number; gg: number; costo: number | null; oltre_dll: boolean; oltre_max_micro: boolean;
  // gli scenari della giornata (fase 5b, 09/12/2026): assenti nelle simulazioni di prima
  migliore?: number; atteso?: number; giorno_p5?: number; giorno_p95?: number; peggiore_dentro?: number;
}
export interface PropSim {
  nome: string; automazione: string; max_micro: number | null; dll: number | null; costo_tentativo: number | null;
  attivazione: number | null; giorni: number; dal: string; al: string; giorni_max: number; righe: RigaSim[];
  calendario?: "feriali";   // assente nelle simulazioni prima dell'8/12/2026: contavano solo i giorni con trade
  proposta?: number | null; // l'indice della riga proposta (fase 5b)
}
export interface PassoFunded { n: number; pct: number; giorno: number; incasso: number }
export interface SogliaFunded {
  soglia: number; ev: number; mediana: number; almeno1: number; bruciati: number; tutti: number; primo: number;
  bruciati_prima?: number; passi?: PassoFunded[];
}
export interface RigaRovina {
  size: number; micro: number; rischio: number; tipico: number; cattivo: number; buono: number; giu: number; dd_tipico: number; margine: number;
}
export interface Personale {
  conto: number; rovina_pct: number; rischio_pct: number; dal_massimo: boolean; mesi: number; margine_micro: number;
  commissione_micro_rt: number; size_max: number; n_sim: number;
}
export interface RovinaSim {
  righe: RigaRovina[]; size_sicura: number | null; rovina: number; conto_min_x1: number | null; dd_x1_p95: number;
  percorsi: number; orizzonte: number; blocco: number; giorni: number; dal: string; al: string; base: number[];
}
export interface Simulazione {
  id: number; titolo: string; stato: string; autore: string; chiesta_il: string; finita_il: string | null;
  durata_s: number | null; errore: string | null; prop_eval_versione: number; prop_funded_versione: number;
  // gli avvisi ricavati leggendo (lab/simulatore.affidabilita): replica al lancio e oggi, periodi
  affidabilita?: { strategie: { nome: string; fase: string; dal: string | null; al: string | null; replica: string | null }[]; periodi: string[] };
  richiesta: {
    modo?: "prop" | "personale"; personale?: Personale | null;
    strategie: { nome: string; slug: string; titolo: string; report_id: number; fase: string; nome_file: string }[];
    micro: number[][]; prop: string[]; dal: string | null; al: string | null; n_sim: number; avvisi: string[];
    funded: { sezione: string; prop: string } | null;
  };
  risultato?: {
    prop: Record<string, PropSim>; correlazioni: { a: string; b: string; r: number }[] | null;
    funded: { sezione: string; nome: string; split: number; orizzonte_giorni: number; calendario?: "feriali";
              regole?: Record<string, number>; attivazione?: number | null; proposta?: number | null;
              righe: { micro: number[]; pass_iid: number; soglie: SogliaFunded[]; migliore: SogliaFunded; ev_tentativo: number }[] } | null;
    personale?: RovinaSim | null;
  } | null;
}

// le destinazioni (lab/ingressi.py, 02/12/2026): lo stato di ogni versione e la prova d'ingresso. Dal 17/12/2026 solo
// per il live: la prop non ha più stati, prove né esclusioni (le prove di prima restano nel DB come storia)
export type StatoDest = "esclusa" | "attiva" | "pronta" | "non entra" | "da riprovare" | "da provare";
export interface Ingresso {
  id: number; destinazione: string; slug: string; book_versione: number | null; storico: boolean; esito: "passa" | "non passa";
  via: string | null; micro: number | null; opzioni: Record<string, unknown>; metriche: Record<string, unknown>; avvisi: string[];
  output?: string; verifica_versione: number | null; prop_eval_versione: number | null; simulazioni_prima: number;
  nota: string | null; autore: string; creata_il: string;
}
export interface VoceDest {
  slug: string; titolo: string; versione: Versione; passo: string; catena: string; stato: StatoDest;
  micro: number | null; scalino?: number | null; deroga: string | null; esclusione: { n: number; nota: string; autore: string; creata_il: string } | null;
  ultima_prova: Ingresso | null; prove: number; simulazioni: number;
}
export interface Destinazione {
  destinazione: string; stati: StatoDest[]; book: { versione: number; prop?: string; conto?: number } | null; prova_possibile: boolean;
  versioni: VoceDest[];
}

// i conti prop e live (lab/conti.py, 02/12/2026): un corpo versionato, l'ultima versione vale; i file nel DB
export const ESITI_CONTO = ["aperto", "pass", "fail", "fail da confermare", "funded", "funded chiuso"] as const;
export interface CorpoConto {
  prop: string | null; prop_eval_versione: number | null; broker: string | null; account_id: string | null;
  book_versione: number | null; strategie: { slug: string; micro: number }[]; acquisto: string | null; inizio: string | null;
  fine: string | null; esito: (typeof ESITI_CONTO)[number]; costo_usd: number; attivazione_usd: number; trade: number | null;
  vinti: number | null; pnl_lordo_usd: number | null; pnl_netto_usd: number | null; payout_usd: number;
  picco_usd?: number | null; nota: string; prova?: boolean;
}
// i trade reali di un conto (lab/trade_reali.py, fase 2): i fill della sentinella attribuiti con il modello in avanti
export interface FillReale {
  ts: string; tipo: "fill" | "iniziali"; esito: string; simbolo?: string; mercato?: string; micro?: number;
  qta_prima?: number; qta_dopo?: number; prezzo?: number | null; prezzo_dal_saldo?: boolean; incerto?: boolean;
  motivo?: string; candidati?: string[]; posizioni?: { simbolo: string; qta: number; prezzo_medio: number | null }[];
  strategie: { slug: string; n: number; evento: string; micro: number }[];
}
export interface TradeReale {
  slug: string; giro_id: number; n: number; lato: number; t_in: string; t_out: string; punti_modello: number; stato: string;
  fill_in: { ts: string; prezzo: number | null } | null; fill_out: { ts: string; prezzo: number | null } | null;
  punti_reali: number | null; scarto_punti: number | null;
}
export interface TradeRealiConto {
  conto: string; dal: string | null; al: string | null; senza_modello: string[];
  modelli: Record<string, { modello_id: number; giro_id: number; al: string; mercato: string }[]>;
  fill: FillReale[]; trade: TradeReale[];
  riepilogo: { fill: Record<string, number>; trade: Record<string, number> };
}
export interface VersioneConto { n: number; corpo: CorpoConto; nota: string; autore: string; creata_il: string }
export interface FileConto { id: number; nome: string; tipo: string; sha256: string; byte: number; autore: string; caricato_il: string }
// i numeri di un conto live dalla sentinella (lab/trade_reali.py, dal_saldo): dal saldo chiuso (equity meno P&L aperto) e dai fill
export interface DalSaldo {
  foto: boolean; dal?: string; al?: string; saldo_inizio_usd?: number; saldo_usd?: number | null; equity_usd?: number;
  realizzato_usd?: number | null; aperto_usd?: number; trade?: number; vinti?: number | null; pnl_trade_usd?: number | null;
  commissioni_usd?: number | null; variazioni_senza_fill?: { ts: string; importo_usd: number }[];
}
export interface Conto {
  id: string; destinazione: string; autore: string; creato_il: string; versione: VersioneConto; versioni: VersioneConto[]; file: FileConto[];
  dal_saldo?: DalSaldo | null;
}
export interface DalVivo {
  ts: string; equity: number | null; pnl_aperto: number | null; limite: number | null; distanza: number | null;
  picco: number | null; mll: number | null; inizio_giorno: number | null; posizioni: { simbolo: string; qta: number }[] | null; avvisi_24h?: number;
}
export interface AvvisoSentinella { ts: string; account: string | null; conto: string | null; livello: string; codice: string; testo: string }
export interface StatoBridge {
  configurato: boolean;
  /** vuoto = tutto a posto */
  problemi: string[];
  stato: { diario: { righe: number; ultima_arrivata: string | null }; barre: { nome: string; caricato_il: string }[];
           regole: { sha256: string } | null } | null;
  lab: { ts: string; errore: string | null } | null;
}
export interface StatoSentinella {
  configurata: boolean; battito: { ts: string; mercato_aperto: boolean; regole: string; righe_cattive?: number } | null;
  avvisi: AvvisoSentinella[]; dal_vivo: Record<string, DalVivo>;
}
export interface TotaliConti {
  conti: number; aperti: number; decisi: number; passati: number; pass_rate: number | null; costo_usd: number;
  attivazione_usd: number; payout_usd: number; guadagno_usd: number; pnl_netto_usd: number;
}

export interface ImpostazioneBreve { tipo: string; versione: number | null; libri?: Record<string, number>; creata_il: string | null; autore: string | null; nota: string | null; superata_da: string | null }
export interface Impostazione { tipo: string; versione: number; corpo: Record<string, unknown>; nota: string; autore: string; creata_il: string; origine: string | null; hash: string; ha_origine_testo: boolean; origine_testo?: string }
export interface Cambio { percorso: string; prima: unknown; dopo: unknown }

export interface Verifica {
  ok: boolean;
  catene: { catena: string; voci: number; ok: boolean; errore: string | null }[];
  impostazioni: { tipo: string; versioni: number; ok: boolean; errore: string | null }[];
}

export const lab = {
  verifica: () => get<Verifica>("/verifica"),
  strategie: () => get<{ strategie: Strategia[] }>("/strategie"),
  strategia: (slug: string) => get<DettaglioStrategia>(`/strategie/${encodeURIComponent(slug)}`),
  documento: (slug: string, tipo: string, v?: number) =>
    get<Documento>(`/strategie/${encodeURIComponent(slug)}/documenti/${tipo}${v ? `?versione=${v}` : ""}`),
  codice: (slug: string, ling: string, v?: number) =>
    get<Codice>(`/strategie/${encodeURIComponent(slug)}/codice/${ling}${v ? `?versione=${v}` : ""}`),
  esporta: (slug: string, ling: string, v: number) =>
    `${BASE}/strategie/${encodeURIComponent(slug)}/codice/${ling}/esporta?versione=${v}`,
  report: (id: number) => get<Report>(`/report/${id}`),
  xlsx: (id: number) => `${BASE}/report/${id}/xlsx`,
  run: (slug: string) => get<{ run: Run[] }>(`/strategie/${encodeURIComponent(slug)}/run`),
  runUna: (id: number) => get<Run>(`/run/${id}`),
  nuovaRun: (slug: string, tipo: string, parametri: Record<string, unknown>, codice_versione?: number) =>
    post<Run>(`/strategie/${encodeURIComponent(slug)}/run`, { tipo, parametri, codice_versione }),
  giudizi: (slug: string) => get<{ giudizi: Giudizio[] }>(`/strategie/${encodeURIComponent(slug)}/giudizi`),
  scheda: (slug: string, x: { nome: string; sessione: string; fuso: string; nota: string }) =>
    chiama<Versione>("PUT", `/strategie/${encodeURIComponent(slug)}/versione`, x),
  verificaBook: (slug: string) => get<VerificaBook>(`/strategie/${encodeURIComponent(slug)}/verifica-book`),
  misuraBook: (slug: string, prop: string) => post<MisuraBook>(`/strategie/${encodeURIComponent(slug)}/misura-book`, { prop }),
  libri: () => get<{ prop: PropConBook[] }>("/book"),
  bookProp: (prop: string) => get<VistaBook>(`/book/${encodeURIComponent(prop)}`),
  book: (prop: string) => get<Impostazione & { corpo: Book }>(`/impostazioni/book?chiave=${encodeURIComponent(prop)}`),
  paperlab: (ritirati = false) => get<PaperlabElenco>(`/paperlab${ritirati ? "?ritirati=true" : ""}`),
  genoma: (id: string) => get<GenomaDettaglio>(`/paperlab/${id}`),
  panchina: () => get<{ strategie: Panchina[]; thread: ThreadModello }>("/modello/panchina"),
  evolvi: () => post<{ generazione: number; nati: number; ritirati: number; genomi_provati: number }>("/paperlab/evolvi", {}),
  segnoGenoma: (id: string, tipo: "pin" | "unpin" | "ritiro", nota: string) => post<unknown>(`/paperlab/${id}/segno`, { tipo, nota: nota || null }),
  proponi: (id: string, nota: string) => post<{ id: number; regole: string; genomi_provati: number }>(`/paperlab/${id}/proponi`, { nota: nota || null }),
  collega: (proposta: number, slug: string) => post<unknown>(`/paperlab/proposte/${proposta}/collega`, { slug }),
  portafoglio: () => get<Impostazione & { corpo: PortafoglioLive }>("/impostazioni/portafoglio_live"),
  verbale: (id: number, esito: string | null, nota: string) =>
    post<Giudizio>(`/giudizi/${id}/verbale`, { esito: esito || null, nota: nota || null }),
  exportDove: () => get<{ cartella: string | null; montata: boolean }>("/export"),
  esportaRepo: () => post<{ cartella: string; nuovi: string[]; cambiati: string[]; uguali: number; estranei: string[] }>("/export"),
  exportZip: `${BASE}/export.zip`,
  // l'export del database (lab/esporta_db.py): Settings del desk
  dbExport: () => get<StatoExportDb>("/db/export"),
  esportaDb: () => post<ExportDb & { tabelle: number; cartella: string }>("/db/export"),
  dbExportScarica: `${BASE}/db/export.dump`,
  dbExportFile: (nome: string) => `${BASE}/db/export/${encodeURIComponent(nome)}`,
  simulazioni: () => get<{ simulazioni: Simulazione[] }>("/simulazioni"),
  simulazione: (id: number) => get<Simulazione>(`/simulazioni/${id}`),
  simula: (corpo: unknown) => post<Simulazione>("/simulazioni", corpo),
  destinazione: (d: string) => get<Destinazione>(`/destinazioni/${d}`),
  prove: (d: string, slug?: string) => get<{ prove: Ingresso[] }>(`/destinazioni/${d}/prove${slug ? `?slug=${encodeURIComponent(slug)}` : ""}`),
  prova: (d: string, id: number) => get<Ingresso>(`/destinazioni/${d}/prove/${id}`),
  nuovaProva: (d: string, slug: string, micro: number) => post<Ingresso>(`/destinazioni/${d}/${encodeURIComponent(slug)}/prova`, { micro }),
  escludi: (d: string, slug: string, esclusa: boolean, nota: string) =>
    post<{ attiva: boolean; nota: string }>(`/destinazioni/${d}/${encodeURIComponent(slug)}/esclusione`, { esclusa, nota }),
  conti: (d: string) => get<{ conti: (Omit<Conto, "versioni" | "file"> & { file: number; versioni: number; dal_vivo: DalVivo | null })[]; totali: TotaliConti }>(`/conti?destinazione=${d}`),
  sentinella: () => get<StatoSentinella>("/sentinella"),
  bridge: () => get<StatoBridge>("/bridge"),
  tradeConto: (id: string) => get<TradeRealiConto>(`/conti/${encodeURIComponent(id)}/trade`),
  storiaConto: (id: string) => get<{ foto: { ts: string; equity: number; limite: number | null; distanza: number | null }[]; avvisi: AvvisoSentinella[] }>(`/conti/${encodeURIComponent(id)}/sentinella`),
  equityConto: (id: string, periodo: PeriodoEquity) => get<SerieEquity>(`/conti/${encodeURIComponent(id)}/equity?periodo=${periodo}`),
  conto: (id: string) => get<Conto>(`/conti/${encodeURIComponent(id)}`),
  apriConto: (id: string, destinazione: string, corpo: Partial<CorpoConto>, nota: string) => post<Conto>("/conti", { id, destinazione, corpo, nota }),
  aggiornaConto: (id: string, corpo: CorpoConto, nota: string, base_n: number) =>
    post<Conto>(`/conti/${encodeURIComponent(id)}`, { corpo, nota, base_n }),
  caricaFileConto: async (id: string, f: File) => {
    const r = await fetch(`${BASE}/conti/${encodeURIComponent(id)}/file?nome=${encodeURIComponent(f.name)}`, { method: "POST", body: f });
    if (!r.ok) throw new Error(`${r.status}: ${JSON.stringify((await r.json().catch(() => ({}))).detail ?? r.statusText)}`);
    return (await r.json()) as FileConto;
  },
  fileConto: (id: string, fid: number) => `${BASE}/conti/${encodeURIComponent(id)}/file/${fid}`,
  impostazioni: () => get<{ impostazioni: ImpostazioneBreve[] }>("/impostazioni"),
  // chiave: la prop, per il book (una catena per prop)
  impostazione: (tipo: string, v?: number, chiave?: string) =>
    get<Impostazione>(`/impostazioni/${tipo}?${new URLSearchParams(Object.entries({ versione: v, chiave }).filter(([, x]) => x).map(([k, x]) => [k, String(x)]))}`),
  versioni: (tipo: string, chiave?: string) =>
    get<{ versioni: Omit<Impostazione, "corpo">[] }>(`/impostazioni/${tipo}/versioni${chiave ? `?chiave=${encodeURIComponent(chiave)}` : ""}`),
  diff: (tipo: string, da?: number, a?: number, chiave?: string) =>
    get<{ da: number | null; a: number; cambi: Cambio[] }>(`/impostazioni/${tipo}/diff?${new URLSearchParams(
      Object.entries({ da, a, chiave }).filter(([, x]) => x).map(([k, x]) => [k, String(x)]))}`),
  salvaImpostazione: (tipo: string, corpo: unknown, nota: string, base: number) =>
    post<Impostazione>(`/impostazioni/${tipo}`, { corpo, nota, base_versione: base }),
  dalVivo: (dest: "prop") => get<DalVivo>(`/dal-vivo/${dest}`),
  confronto: (modelloId: number) => get<{ stato: StatoVivo | null; il: string; dettagli: DettagliVivo }>(`/modello/${modelloId}/confronto`),
  robustezza: (slug: string) => get<Robustezza>(`/strategie/${encodeURIComponent(slug)}/robustezza`),
};

// Il dal vivo contro il backtest (fase 3 del piano del live, lab/dal_vivo.py): il modello in avanti di ogni
// strategia del book contro i percorsi ricampionati del suo OOS, in dollari per 1 micro della prop.
export type StatoVivo = "rodaggio" | "buona" | "avviso" | "critica";
export interface SoglieVivo {
  rodaggio_trade: number; finestra_trade: number; avviso_percentile: number; critico_percentile: number;
  drawdown_avviso_percentile: number; drawdown_critico_percentile: number; blocco_trade: number; blocco_sessioni: number;
}
export interface RiepilogoVivo { trade: number; vinti_pct: number | null; media: number | null; netto: number; pf: number | null; dd_peggiore: number }
export interface DettagliVivo {
  slug: string; dal: string; al: string; trade: number; stato: StatoVivo | null; errore?: string;
  soglie: SoglieVivo | null; blocco_trade: number; blocco_sessioni: number; prop: string; costi_da?: string; micro_nel_book: number | null;
  oos: { report_id: number; nome_file: string; fonte: string; costo_micro: number; avviso: string | null };
  riepilogo: { vivo: RiepilogoVivo; oos: RiepilogoVivo };
  finestre: { n: number; vivo: number; p5: number; mediana: number; p95: number; percentile: number }[];
  finestra?: { n: number; soglia_avviso: number; soglia_critica: number };
  drawdown: { attuale: number; massimo: number; percentile?: number; p95?: number; p99?: number; linea_avviso?: number; linea_critica?: number };
  sana?: { avviso_pct: number; critica_pct: number };
  ventaglio?: { giorni: string[]; modello: number[]; p5: number[]; p25: number[]; p50: number[]; p75: number[]; p95: number[]; percentile: number };
}
// In avanti contro il backtest (15/12/2026): lo stesso confronto, per ogni modello con un OOS (book, panchina, idee).
// Qui i numeri della tabella del Paperlab; il dettaglio (ventaglio, tabelle) è lab.confronto(modello_id).
export interface ConfrontoAvanti {
  stato: StatoVivo | null; prima: StatoVivo | null; il: string; prop?: string; trade: number; senza_soglie: boolean;
  finestra: { n: number; vivo: number; percentile: number } | null;
  drawdown: { attuale: number; percentile?: number; linea_avviso?: number; linea_critica?: number };
  sana?: { avviso_pct: number; critica_pct: number }; ventaglio?: number; oos: string; netto: number;
}
export interface DalVivo {
  destinazione: string; perimetro_versione: number | null; libri: Record<string, number>; soglie: SoglieVivo | null;
  strategie: { slug: string; prop: string; dal: string; stato: StatoVivo | null; prima?: StatoVivo | null; il?: string;
               perimetro_versione?: number; book_versione?: number; dettagli: DettagliVivo | null }[];
}

export type ExportDb = { nome: string; byte: number; il: string };
export type StatoExportDb = { cartella: string | null; montata: boolean; export: ExportDb[] };

// la serie dell'equity di un conto (lab/sentinella.py serie): ridotta nel server, `buco` = sentinella ferma prima di questo punto
export type PeriodoEquity = "giorno" | "settimana" | "tutto";
export type SerieEquity = {
  periodo: PeriodoEquity; dal: string | null; ultima: string | null; foto: number; foto_totali: number;
  con_limite: boolean; intervallo_s: number | null;
  punti: { ts: string; equity: number; aperto: number; limite: number | null; buco: boolean }[];
};

export const quando = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "short" }) : "—";

// i passi della costruzione, in ordine (lab/strategie.py PASSI): per filtrare e ordinare
export const PASSI = ["nata", "ipotesi", "critica", "misurata", "spec", "spec bloccata", "codice", "s1", "is", "oos", "book"];
export const indicePasso = (p: string) => PASSI.indexOf(p);

// la robustezza della versione (lab/robustezza.py, fase 6, 09/12/2026): i controlli senza griglia sui trade dell'IS
export interface CostiK { k: number; netto: number; media: number; t: number | null; pf: number | null }
export interface Robustezza {
  slug: string; report_id: number; nome_file: string; fonte: string; trade: number; dal: string; al: string;
  perimetro_versione: number | null; slippage_tick_per_lato: number; commissione_rt: number; costo_per_trade: number;
  avviso: string | null;
  costi_x1: CostiK; costi_x2: CostiK; costi_x4: CostiK;
  senza_migliori: { tolti: number; pf: number | null; netto: number; t: number | null };
  permutazione: { p: number; permutazioni: number };
  anni: { anno: string; trade: number; netto: number; t: number | null }[];
  dsr: { dsr: number | null; sharpe: number | null; sharpe_caso: number | null; prove: number };
  esiti: Record<string, boolean | null> | null; passati: number | null; controlli: number;
  is_spec_versione: number | null; griglia: GrigliaEsito | null;
}
export interface GrigliaEsito {
  run_id: number; codice_versione: number; spec_versione: number | null; punti: number; esiti_griglia: Record<string, boolean | null> | null;
  intervalli: Record<string, number[]>; spec: Record<string, number>;
  heatmap: { p: Record<string, number>; netto: number; t: number | null; trade: number }[];
  vicini: { quota: number | null; n: number }; quota_in_guadagno: number;
  wf: { anni: { anno: string; scelti: Record<string, number>; netto: number }[]; netto: number; t: number | null; quota_anni: number | null } | null;
  pbo: number | null;
}

// La pagina della strategia: via A e gate marginale contro il book di una prop (17/12/2026, solo informativi: nessuno
// stato, nessuna prova d'ingresso). Soglie e parametri vengono dal Lab (verifica_prop), il desk non ne scrive.
export type CriterioViaA = { id: string; nome: string; ok: boolean; valore: number; mostra: string };
export type ViaA = {
  verifica_versione: number; disponibile: boolean; mancano: string[]; via_a: boolean | null;
  is: { criteri: CriterioViaA[]; n: number } | null; oos: { criteri: CriterioViaA[]; n: number } | null;
  trade_peggiore: { valore: number; max: number; ok: boolean } | null;
};
export type MisuraBook = {
  id: number; creata_il: string; slug: string; prop: string; book_versione: number; inversa: boolean; micro: number;
  esito: "passa" | "non passa"; probabilita: { senza: { iid: number; contiguo: number }; con: { iid: number; contiguo: number } } | null;
  delta_iid_pp: number | null; delta_contiguo_pp: number | null; giornata_peggiore: number | null; dll: number | null;
  avg_candidata_per_micro: number | null; criteri: { nome: string; ok: boolean; valore?: number }[];
  trade_peggiore: { valore: number; max: number; ok: boolean }; n_sim: number; seed: number;
  verifica_versione: number; prop_eval_versione: number; avvisi: string[]; output: string;
  book: { slug: string; report_id: number; micro: number }[]; volte: number;
};
export type MisureProp = {
  prop: string; nome: string; book_versione: number; nel_book: boolean; volte: number; volte_tutte_le_versioni: number;
  ultima: (Omit<MisuraBook, "volte">) | null;
};
export type VerificaBook = { via_a: ViaA; book: MisureProp[] };
