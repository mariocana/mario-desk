// Il simulatore delle prop (lab/simulatore.py): scegli le strategie (un report ciascuna: l'OOS se c'è), i micro,
// le prop e una finestra; il Lab fa girare book_sim (e funded_sim, se chiesto) in background e salva il
// risultato. Non è un verdetto: non cambia niente delle strategie.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { lab, quando, type Numeri, type PropSim, type RovinaSim, type Simulazione, type Strategia } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Bottone, Campo, Pannello, Scelta, Tabella, Stato, type ToniStato, ApriRiga } from "../gex/ui";

const usd = (x: number | null | undefined) =>
  x == null ? "—" : `${x < 0 ? "−" : ""}$${Math.abs(x).toLocaleString("it-IT", { maximumFractionDigits: 0 })}`;
const pc = (x: number, d = 1) => `${x.toFixed(d)}%`;
const input = "rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none";
const giorno = (d: string) => d.split("-").reverse().join("/");
const periodo = (m?: Numeri) => (m?.periodo_dal ? `${giorno(m.periodo_dal)} → ${giorno(m.periodo_al!)}` : `${m?.dal} → ${m?.al}`);
const ROSSO = "rounded border border-red-500/60 bg-red-500/15 px-1 font-mono text-[10px] text-red-300";

// Replica MultiCharts non ok: avvisa, non blocca. `ferma` è l'ultima replica di ogni fase (lab/strategie.stato)
function ReplicaNonOk({ s, fase }: { s: Strategia; fase?: string }) {
  if (!s.ferma.length) return null;
  return (
    <span className={ROSSO}>
      replica non ok ({s.ferma.map((f) => f.toUpperCase()).join(", ")}){fase && s.ferma.includes(fase) ? " · è la fase usata" : ""}
    </span>
  );
}

// Lo stesso conto di lab/simulatore.avvisi_periodo, solo per dirlo prima di lanciare: oltre 7 giorni di differenza,
// dentro la finestra scelta. Il rifiuto invece guarda i periodi interi, come il server
function avvisoPeriodi(mm: Numeri[], finestraDal: string, finestraAl: string): string | null {
  if (mm.length < 1 || mm.some((m) => !m.periodo_dal || !m.periodo_al)) return null;
  const interi = mm.map((m) => [m.periodo_dal!, m.periodo_al!] as const);
  if (interi.map((x) => x[0]).sort().at(-1)! > interi.map((x) => x[1]).sort()[0]!)
    return "I periodi dei report non si sovrappongono: il Lab rifiuta la simulazione.";
  const dentro = interi.map(([a, b]) => [finestraDal > a ? finestraDal : a, finestraAl && finestraAl < b ? finestraAl : b] as const)
    .filter(([a, b]) => a <= b);
  const fuori = mm.length - dentro.length;
  if (fuori) return `${fuori} ${fuori === 1 ? "strategia non ha" : "strategie non hanno"} nessun giorno nella finestra scelta.`;
  const giorni = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;
  const [dal, al] = [dentro.map((x) => x[0]).sort(), dentro.map((x) => x[1]).sort()];
  if (giorni(dal[0]!, dal.at(-1)!) <= 7 && giorni(al[0]!, al.at(-1)!) <= 7) return null;
  return `I periodi non coincidono: tutte insieme dal ${giorno(dal.at(-1)!)} al ${giorno(al[0]!)}. Fuori da lì il book ha solo una parte delle strategie.`;
}

const STATO_SIM: Record<string, ToniStato> = { fatta: "ok", errore: "problema", "in corso": "attesa", "in coda": "attesa" };

type Scelta_ = { fase: "oos" | "is"; micro: string };
type Modo = "prop" | "personale";

// modo "prop" nel tab Prop; "personale" (fase 5, il rischio di rovina del conto personale) nel tab Live
export function Simulatore(p: { aperta?: number | null; setAperta?: (id: number | null) => void; modo?: Modo; propIniziale?: string }) {
  const modo = p.modo ?? "prop";
  const [interna, setInterna] = useState<number | null>(null);
  const aperta = p.setAperta ? (p.aperta ?? null) : interna;
  const setAperta = p.setAperta ?? setInterna;
  return (
    <div className="space-y-4">
      <Modulo onFatta={setAperta} modo={modo} propIniziale={p.propIniziale} />
      <Elenco aperta={aperta} apri={setAperta} modo={modo} />
      {aperta !== null && <Risultato id={aperta} />}
    </div>
  );
}

function Modulo({ onFatta, modo, propIniziale }: { onFatta: (id: number) => void; modo: Modo; propIniziale?: string }) {
  const personale = modo === "personale";
  const qc = useQueryClient();
  const st = useQuery({ queryKey: ["lab-strategie"], queryFn: lab.strategie });
  const pe = useQuery({ queryKey: ["lab-imp", "prop_eval", undefined], queryFn: () => lab.impostazione("prop_eval") });
  const pf = useQuery({ queryKey: ["lab-imp", "prop_funded", undefined], queryFn: () => lab.impostazione("prop_funded") });
  const vp = useQuery({ queryKey: ["lab-imp", "verifica_prop", undefined], queryFn: () => lab.impostazione("verifica_prop") });
  const cb = useQuery({ queryKey: ["lab-imp", "commissioni_base", undefined], queryFn: () => lab.impostazione("commissioni_base"), enabled: modo === "personale", retry: false });
  const [scelte, setScelte] = useState<Record<string, Scelta_>>({});
  const [cerca, setCerca] = useState("");
  const [combo, setCombo] = useState("");
  const [prop, setProp] = useState<string[] | null>(null);
  const [dal, setDal] = useState("");
  const [al, setAl] = useState("");
  const [nSim, setNSim] = useState(10000);
  const [funded, setFunded] = useState(false);
  const [sezione, setSezione] = useState("");
  const [titolo, setTitolo] = useState("");
  const vl = useQuery({ queryKey: ["lab-imp", "verifica_live", undefined], queryFn: () => lab.impostazione("verifica_live"), enabled: personale });
  const [pers, setPers] = useState<Record<string, string>>({});

  const programmi = (pe.data?.corpo.programmi ?? {}) as Record<string, { nome: string }>;
  const sezioni = Object.keys((pf.data?.corpo.programmi ?? {}) as Record<string, unknown>);
  // la prop scelta nel tab Prop (o, senza, quella del gate marginale) è quella di partenza; la scelta a mano la sostituisce
  const propDefault = propIniziale ?? ((vp.data?.corpo.gate_marginale ?? {}) as { prop?: string }).prop;
  const props = prop ?? (propDefault ? [propDefault] : []);
  // il conto personale: i valori di partenza dalla bozza di verifica_live e le commissioni di MNQ di commissioni_base
  const rischio = ((vl.data?.corpo ?? {}) as { rischio?: { conto_min?: number; dd_stop_programma_pct?: number } }).rischio;
  const pd = (cb.data?.corpo ?? {}) as { comm_micro_rt?: number };
  const valori: Record<string, string> = {
    conto: String(rischio?.conto_min ?? 100000), rovina_pct: String(rischio?.dd_stop_programma_pct ?? 15), rischio_pct: "5",
    mesi: "12", margine_micro: "100", commissione_micro_rt: String(pd?.comm_micro_rt ?? 1), size_max: "20", n_sim: "2000",
    dal_massimo: "si", ...pers,
  };
  const numero = (k: string) => Number(valori[k]);
  // le versioni con un report IS o OOS; prima le vive, poi per strategia
  const conReport = useMemo(() => (st.data?.strategie ?? [])
    .filter((s) => s.numeri?.oos?.n || s.numeri?.is?.n)
    .sort((a, b) => Number(!!a.uccisa) - Number(!!b.uccisa) || a.slug.localeCompare(b.slug)), [st.data]);
  const viste = conReport.filter((s) => !cerca || s.slug.includes(cerca.toLowerCase()) || s.titolo.toLowerCase().includes(cerca.toLowerCase()));
  const scelti = conReport.filter((s) => scelte[s.slug]);

  const attiva = (s: Strategia) => setScelte((x) => {
    const n = { ...x };
    if (n[s.slug]) delete n[s.slug];
    else n[s.slug] = { fase: s.numeri?.oos?.n ? "oos" : "is", micro: personale ? "1" : "0,1,2" };
    return n;
  });
  const corpo = () => personale ? ({
    modo: "personale", titolo,
    strategie: scelti.map((s) => ({ slug: s.slug, report_id: s.numeri?.[scelte[s.slug].fase]?.report_id,
                                    micro: [Number(scelte[s.slug].micro.split(",")[0].trim())] })),
    dal: dal || null, al: al || null,
    personale: { conto: numero("conto"), rovina_pct: numero("rovina_pct"), rischio_pct: numero("rischio_pct"),
                 dal_massimo: valori.dal_massimo === "si", mesi: numero("mesi"), margine_micro: numero("margine_micro"),
                 commissione_micro_rt: numero("commissione_micro_rt"), size_max: numero("size_max"), n_sim: numero("n_sim") },
  }) : ({
    titolo,
    strategie: scelti.map((s) => ({ slug: s.slug, report_id: s.numeri?.[scelte[s.slug].fase]?.report_id,
                                    micro: scelte[s.slug].micro.split(",").map((x) => Number(x.trim())) })),
    micro: combo.trim() ? combo.split(",").map((c) => c.trim().split("/").map(Number)) : null,
    prop: props, dal: dal || null, al: al || null, n_sim: nSim,
    funded: funded ? { sezione: sezione || null, prop: props[0] } : null,
  });
  const m = useMutation({
    mutationFn: () => lab.simula(corpo()),
    onSuccess: (d) => { qc.invalidateQueries({ queryKey: ["lab-sim"] }); qc.invalidateQueries({ queryKey: ["lab-dest"] }); onFatta(d.id); },
  });

  return (
    <Pannello titolo={personale ? "NUOVA SIMULAZIONE · strategie e micro della size ×1" : "NUOVA SIMULAZIONE · strategie, micro, prop"}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <input value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="cerca una strategia" className={cn(input, "w-full")} />
          <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1 scrollbar-thin">
            {viste.map((s) => (
              <label key={s.slug} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-xs hover:bg-bg-elevated">
                <input type="checkbox" checked={!!scelte[s.slug]} onChange={() => attiva(s)} />
                <span className="font-mono text-fg">{s.slug}</span>
                {s.versione && <span className="text-[10px] text-fg-muted">{s.versione.strategia_titolo} · {s.versione.nome}</span>}
                {s.uccisa && <span className="font-mono text-[10px] text-red-400">uccisa</span>}
                <ReplicaNonOk s={s} />
                <span className="ml-auto font-mono text-[10px] text-fg-dim">
                  {s.numeri?.oos?.n ? `OOS ${s.numeri.oos.n} trade · PF ${s.numeri.oos.pf?.toFixed(2) ?? "—"}` : `IS ${s.numeri?.is?.n} trade`}
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          {scelti.length > 0 && (
            <Tabella testa={["STRATEGIA", "REPORT", personale ? "MICRO (×1)" : "MICRO (griglia)"]}>
              {scelti.map((s) => (
                <tr key={s.slug}>
                  <td className="font-mono">{s.slug} <ReplicaNonOk s={s} fase={scelte[s.slug].fase} /></td>
                  <td>
                    <Scelta value={scelte[s.slug].fase} onChange={(e) => setScelte((x) => ({ ...x, [s.slug]: { ...x[s.slug], fase: e.target.value as "oos" | "is" } }))}>
                      {s.numeri?.oos?.n ? <option value="oos">OOS ({periodo(s.numeri.oos)})</option> : null}
                      {s.numeri?.is?.n ? <option value="is">IS ({periodo(s.numeri.is)})</option> : null}
                    </Scelta>
                  </td>
                  <td><input value={scelte[s.slug].micro} onChange={(e) => setScelte((x) => ({ ...x, [s.slug]: { ...x[s.slug], micro: e.target.value } }))}
                    className={cn(input, "w-24")} /></td>
                </tr>
              ))}
            </Tabella>
          )}
          <Avvisi tono="attenzione" testi={[avvisoPeriodi(scelti.map((s) => s.numeri![scelte[s.slug].fase]!), dal, al)]} />
          {personale && (
            <div className="flex flex-wrap items-end gap-3">
              {([["conto", "conto $"], ["rovina_pct", "rovina: drawdown del %"], ["rischio_pct", "rischio accettato %"],
                 ["mesi", "mesi"], ["margine_micro", "margine $ per micro"], ["commissione_micro_rt", "commissione $ a micro (a/r)"],
                 ["size_max", "size fino a ×"], ["n_sim", "percorsi"]] as const).map(([k, et]) => (
                <Campo key={k} etichetta={et}>
                  <input value={valori[k]} onChange={(e) => setPers((x) => ({ ...x, [k]: e.target.value }))} className={cn(input, "w-24")} />
                </Campo>
              ))}
              <Campo etichetta="drawdown misurato dal">
                <Scelta value={valori.dal_massimo} onChange={(e) => setPers((x) => ({ ...x, dal_massimo: e.target.value }))}>
                  <option value="si">saldo più alto</option><option value="no">saldo iniziale</option>
                </Scelta>
              </Campo>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-3">
            {!personale && (
            <Campo etichetta="combinazioni (al posto della griglia)">
              <input value={combo} onChange={(e) => setCombo(e.target.value)} placeholder="2/1/1, 1/1/1" className={cn(input, "w-40")} />
            </Campo>
            )}
            <Campo etichetta="dal"><input type="date" value={dal} onChange={(e) => setDal(e.target.value)} className={input} /></Campo>
            <Campo etichetta="al"><input type="date" value={al} onChange={(e) => setAl(e.target.value)} className={input} /></Campo>
            {!personale && (
            <Campo etichetta="simulazioni">
              <Scelta value={nSim} onChange={(e) => setNSim(Number(e.target.value))}>
                {[2000, 10000, 20000].map((n) => <option key={n} value={n}>{n.toLocaleString("it-IT")}</option>)}
              </Scelta>
            </Campo>
            )}
          </div>
          {!personale && <div className="flex flex-wrap gap-x-3 gap-y-1">
            {Object.entries(programmi).map(([k, p]) => (
              <label key={k} className="flex items-center gap-1 text-xs">
                <input type="checkbox" checked={props.includes(k)}
                  onChange={() => setProp(props.includes(k) ? props.filter((x) => x !== k) : [...props, k])} />
                {p.nome}
              </label>
            ))}
          </div>}
          <div className="flex flex-wrap items-end gap-3">
            {!personale && <label className="flex items-center gap-1 text-xs">
              <input type="checkbox" checked={funded} onChange={() => setFunded(!funded)} /> anche il conto funded (EV dei payout)
            </label>}
            {!personale && funded && (
              <Scelta value={sezione} onChange={(e) => setSezione(e.target.value)}>
                {sezioni.map((x) => <option key={x} value={x}>{x}</option>)}
              </Scelta>
            )}
            <input value={titolo} onChange={(e) => setTitolo(e.target.value)} placeholder="titolo (facoltativo)" className={cn(input, "w-56")} />
            <Bottone primo disabled={!scelti.length || (!personale && !props.length) || m.isPending} onClick={() => m.mutate()}>Simula</Bottone>
          </div>
          <Avvisi testi={[m.isError ? (m.error as Error).message : null]} />
        </div>
      </div>
    </Pannello>
  );
}

function Elenco({ aperta, apri, modo }: { aperta: number | null; apri: (id: number) => void; modo: Modo }) {
  const q = useQuery({
    queryKey: ["lab-sim"], queryFn: lab.simulazioni,
    refetchInterval: (x) => (x.state.data?.simulazioni.some((s) => s.stato === "in coda" || s.stato === "in corso") ? 3000 : 30000),
  });
  const el = (q.data?.simulazioni ?? []).filter((s) => (s.richiesta.modo ?? "prop") === modo);
  if (!el.length) return null;
  return (
    <Pannello titolo="SIMULAZIONI">
      <Tabella testa={["#", "TITOLO", "STATO", "CHIESTA", "DURATA"]}>
        {el.map((s) => (
          <tr key={s.id} onClick={() => apri(s.id)} className={cn("cursor-pointer hover:bg-bg-elevated", s.id === aperta && "bg-bg-elevated")}>
            <td className="font-mono"><ApriRiga aperta={s.id === aperta}>{s.id}</ApriRiga></td><td>{s.titolo}</td>
            <td><Stato tono={STATO_SIM[s.stato] ?? "attesa"} className="font-mono">{s.stato}</Stato></td>
            <td className="whitespace-nowrap text-fg-muted">{quando(s.chiesta_il)}</td>
            <td className="font-mono text-fg-muted">{s.durata_s != null ? `${s.durata_s.toFixed(0)} s` : "—"}</td>
          </tr>
        ))}
      </Tabella>
    </Pannello>
  );
}

function Risultato({ id }: { id: number }) {
  const q = useQuery({
    queryKey: ["lab-sim", id], queryFn: () => lab.simulazione(id),
    refetchInterval: (x) => (x.state.data && ["fatta", "errore"].includes(x.state.data.stato) ? false : 3000),
  });
  const s = q.data;
  if (!s) return null;
  const r = s.risultato;
  return (
    <Pannello titolo={`SIMULAZIONE #${s.id} · ${s.titolo}`}>
      <div className="mb-2 space-y-0.5 text-[11px] text-fg-muted">
        {s.richiesta.strategie.map((p) => {
          const a = s.affidabilita?.strategie.find((x) => x.nome === p.nome);
          return (
            <div key={p.nome}>
              <span className="font-mono text-fg">{p.nome}</span>: {p.nome_file} ({p.fase.toUpperCase()})
              {a?.dal && <> · periodo {giorno(a.dal)} → {giorno(a.al!)}</>}
              {a?.replica && <> <span className={ROSSO}>{a.replica}</span></>}
            </div>
          );
        })}
        {s.richiesta.personale && <div>conto {usd(s.richiesta.personale.conto)} · rovina {s.richiesta.personale.rovina_pct}% dal saldo {s.richiesta.personale.dal_massimo ? "più alto" : "iniziale"} · rischio accettato {s.richiesta.personale.rischio_pct}% · {s.richiesta.personale.mesi} mesi · commissione {usd(s.richiesta.personale.commissione_micro_rt)} a micro + slippage del perimetro</div>}
        <div>{s.richiesta.modo === "personale" ? `${s.richiesta.personale?.n_sim.toLocaleString("it-IT")} percorsi` : `${s.richiesta.n_sim.toLocaleString("it-IT")} simulazioni per combinazione · prop_eval v${s.prop_eval_versione}`}
          {s.richiesta.dal || s.richiesta.al ? ` · finestra ${s.richiesta.dal ?? "inizio"} → ${s.richiesta.al ?? "fine"}` : ""}</div>
      </div>
      <Avvisi tono="attenzione" testi={[s.affidabilita?.periodi.length ? s.affidabilita.periodi.join(" ") : null, ...s.richiesta.avvisi]} />
      <Avvisi testi={[s.errore]} />
      {!r && s.stato !== "errore" && <p className="text-xs text-accent">{s.stato}…</p>}
      {r?.correlazioni && (
        <div className="mb-3 font-mono text-[11px] text-fg-muted">
          correlazione del P&L giornaliero: {r.correlazioni.map((c) => `${c.a}/${c.b} ${c.r.toFixed(2)}`).join(" · ")}
        </div>
      )}
      {r && Object.entries(r.prop).map(([k, p]) => <TabellaProp key={k} p={p} nomi={s.richiesta.strategie.map((x) => x.nome)} />)}
      {r?.funded && <Funded f={r.funded} />}
      {r?.personale && <Rovina r={r.personale} rischio={s.richiesta.personale?.rischio_pct ?? 5} conto={s.richiesta.personale?.conto ?? 0} />}
    </Pannello>
  );
}

function TabellaProp({ p, nomi }: { p: PropSim; nomi: string[] }) {
  const migliore = Math.max(...p.righe.map((x) => x.iid));
  const scenari = p.righe.some((x) => x.atteso != null);
  const prop = p.proposta != null ? p.righe[p.proposta] : null;
  return (
    <div className="mb-4">
      <div className="mb-1 text-xs text-fg">
        {p.nome} <span className="text-fg-muted">· {p.giorni} {p.calendario === "feriali" ? "feriali" : "giorni con trade"} {p.dal} → {p.al} · {usd(p.costo_tentativo)} a tentativo
          · DLL {usd(p.dll)} · automazione {p.automazione}{p.max_micro ? ` · max ${p.max_micro} micro` : ""}</span>
      </div>
      {prop && (
        <div className="mb-1 text-xs">
          <span className="font-mono text-accent">PROPOSTA {prop.micro.join(" / ")}</span>
          <span className="text-fg-muted"> · {prop.costo != null ? `il costo per funded più basso, ${usd(prop.costo)}` : "il pass rate più alto"} senza le righe oltre il DLL o i micro della prop ·
            pass {pc(prop.iid)} [{pc(prop.iid_lo, 0)}–{pc(prop.iid_hi, 0)}] · scelta sugli stessi dati: il pass rate vero sarà più basso</span>
        </div>
      )}
      <Tabella testa={[nomi.join(" / "), "NETTO", "t", "MAX DD", "GIORNO PEGGIORE", ...(scenari ? ["DENTRO IL GIORNO", "GIORNO 5° · ATTESO · 95°", "MIGLIORE"] : []),
                       "PASS IID (95%)", "CONTIGUO", "EDGE 0", "GG", "$/FUNDED", ""]}>
        {p.righe.map((x, i) => (
          <tr key={x.micro.join("/")} className={cn((i === p.proposta || (p.proposta == null && x.iid === migliore)) && "bg-bg-elevated")}>
            <td className="font-mono text-fg">{x.micro.join(" / ")}{i === p.proposta && <span className="ml-1 text-[10px] text-accent">proposta</span>}</td>
            <td className={cn("text-right font-mono", x.net >= 0 ? "text-green-400" : "text-red-400")}>{usd(x.net)}</td>
            <td className="text-right font-mono">{x.t.toFixed(2)}</td>
            <td className="text-right font-mono">{usd(x.dd)}</td>
            <td className={cn("text-right font-mono", x.oltre_dll && "text-red-400")}>{usd(x.peggiore)}</td>
            {scenari && <>
              <td className="text-right font-mono text-fg-muted" title="il punto più basso dentro la giornata peggiore">{usd(x.peggiore_dentro)}</td>
              <td className="whitespace-nowrap text-right font-mono" title="su tutti i feriali, anche senza trade">
                <span className="text-red-400">{usd(x.giorno_p5)}</span> · {usd(x.atteso)} · <span className="text-green-400">{usd(x.giorno_p95)}</span></td>
              <td className="text-right font-mono text-green-400">{usd(x.migliore)}</td>
            </>}
            <td className={cn("text-right font-mono", x.iid === migliore && "text-accent")}>
              {pc(x.iid)} <span className="text-fg-dim">[{pc(x.iid_lo, 0)}–{pc(x.iid_hi, 0)}]</span></td>
            <td className="text-right font-mono">{pc(x.contiguo)}</td>
            <td className="text-right font-mono text-fg-muted">{pc(x.edge0)}</td>
            <td className="text-right font-mono">{x.gg.toFixed(0)}</td>
            <td className="text-right font-mono">{usd(x.costo)}</td>
            <td className="text-[10px] text-red-400">{[x.oltre_dll && "oltre il DLL", x.oltre_max_micro && "oltre max micro"].filter(Boolean).join(" · ")}</td>
          </tr>
        ))}
      </Tabella>
    </div>
  );
}

const REGOLE: [string, string][] = [["conto", "conto"], ["mll", "MLL"], ["lock_sopra_conto", "blocco sopra il conto"],
  ["dll", "DLL"], ["giorni_qual", "giorni qualificanti"], ["giorno_min", "minimo di un giorno qualificante"],
  ["payout_min", "payout minimo"], ["payout_max", "payout massimo"], ["payout_n", "payout prima del live"]];

function Funded({ f }: { f: NonNullable<NonNullable<Simulazione["risultato"]>["funded"]> }) {
  const [riga, setRiga] = useState<number | null>(null);
  const aperta = riga ?? f.proposta ?? null;
  const m = aperta != null ? f.righe[aperta]?.migliore : null;
  return (
    <div className="mb-4">
      <div className="mb-1 text-xs text-fg">
        FUNDED {f.nome} <span className="text-fg-muted">· split {(100 * f.split).toFixed(0)}% · {f.orizzonte_giorni} {f.calendario === "feriali" ? "feriali" : "giorni con trade"} ·
          EV = $ incassati dal trader per conto, con la soglia di payout migliore</span>
      </div>
      {f.regole && (
        <div className="mb-1 text-[11px] text-fg-muted">
          {f.attivazione ? `attivazione ${usd(f.attivazione)} · ` : ""}
          {REGOLE.filter(([k]) => f.regole![k] != null).map(([k, n]) => `${n} ${k.startsWith("giorni") || k === "payout_n" ? f.regole![k] : usd(f.regole![k])}`).join(" · ")}
          {f.regole.payout_quota != null && ` · si chiede il ${(100 * f.regole.payout_quota).toFixed(0)}% del profitto`}
        </div>
      )}
      <Tabella testa={["MICRO", "PASS EVAL", "SOGLIA", "EV", "MEDIANA", "≥1 PAYOUT", "BRUCIATI", "TUTTI I PAYOUT", "1° PAYOUT (GG)", "EV A TENTATIVO"]}>
        {f.righe.map((x, i) => (
          <tr key={x.micro.join("/")} onClick={() => setRiga(i)} className={cn("cursor-pointer", i === aperta && "bg-bg-elevated")}>
            <td className="font-mono text-fg"><ApriRiga aperta={i === aperta}>{x.micro.join(" / ")}</ApriRiga>{i === f.proposta && <span className="ml-1 text-[10px] text-accent">proposta</span>}</td>
            <td className="text-right font-mono">{pc(x.pass_iid)}</td>
            <td className="text-right font-mono">{usd(x.migliore.soglia)}</td>
            <td className="text-right font-mono text-green-400">{usd(x.migliore.ev)}</td>
            <td className="text-right font-mono">{usd(x.migliore.mediana)}</td>
            <td className="text-right font-mono">{pc(x.migliore.almeno1, 0)}</td>
            <td className="text-right font-mono">{pc(x.migliore.bruciati, 0)}</td>
            <td className="text-right font-mono">{pc(x.migliore.tutti, 0)}</td>
            <td className="text-right font-mono">{x.migliore.primo.toFixed(0)}</td>
            <td className={cn("text-right font-mono", x.ev_tentativo >= 0 ? "text-green-400" : "text-red-400")}>{usd(x.ev_tentativo)}</td>
          </tr>
        ))}
      </Tabella>
      {m?.passi && aperta != null && (
        <div className="mt-2">
          <div className="mb-1 text-xs text-fg">
            PASSO PER PASSO · {f.righe[aperta].micro.join(" / ")} <span className="text-fg-muted">· soglia {usd(m.soglia)} ·
              {m.bruciati_prima != null && ` il ${pc(m.bruciati_prima, 1)} brucia il conto prima del primo payout`}</span>
          </div>
          <Tabella testa={["PAYOUT", "CI ARRIVA", "GIORNO MEDIANO", "INCASSO MEDIANO (AL TRADER)"]}>
            {m.passi.map((x) => (
              <tr key={x.n}>
                <td className="font-mono">{x.n}°</td>
                <td className="text-right font-mono">{pc(x.pct)}</td>
                <td className="text-right font-mono">{x.giorno.toFixed(0)}</td>
                <td className="text-right font-mono text-green-400">{usd(x.incasso)}</td>
              </tr>
            ))}
          </Tabella>
          {!m.passi.length && <p className="text-xs text-fg-dim">Nessun conto arriva al primo payout.</p>}
        </div>
      )}
    </div>
  );
}

function Rovina({ r, rischio, conto }: { r: RovinaSim; rischio: number; conto: number }) {
  const sicura = r.righe.find((x) => x.size === r.size_sicura);
  const x1 = r.righe[0];
  const pct = (x: number) => (conto ? ` · ${((100 * x) / conto).toFixed(1)}%` : "");
  const kpi: [string, string, string][] = [
    ["SIZE PIÙ GRANDE SICURA", r.size_sicura ? `×${r.size_sicura}` : "nessuna", sicura ? `${sicura.micro} micro al massimo insieme · rischio ${pc(sicura.rischio)}` : `già ×1 ha un rischio di ${pc(x1.rischio)}`],
    ["RISCHIO DI ROVINA", sicura ? pc(sicura.rischio) : pc(x1.rischio), `limite ${pc(rischio, 0)} · perdere ${usd(r.rovina)} in ${Math.round(r.orizzonte / 21)} mesi`],
    ["12 MESI TIPICI", usd((sicura ?? x1).tipico), `percorso mediano${pct((sicura ?? x1).tipico)}`],
    ["CASO BRUTTO (1 SU 20)", usd((sicura ?? x1).cattivo), `caso buono ${usd((sicura ?? x1).buono)}`],
    ["DRAWDOWN PEGGIORE TIPICO", usd((sicura ?? x1).dd_tipico), "nel punto peggiore dentro la giornata"],
    ["CONTO MINIMO PER ×1", usd(r.conto_min_x1), `con questa rovina e questo rischio`],
  ];
  return (
    <div className="mb-4 space-y-3">
      <div className="text-xs text-fg-muted">CONTO PERSONALE · {r.giorni} feriali {r.dal} → {r.al} · {r.percorsi.toLocaleString("it-IT")} percorsi di {r.orizzonte} feriali a blocchi di {r.blocco} · size ×1 = {r.base.join(" / ")} micro</div>
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {kpi.map(([t, v, d]) => (
          <div key={t} className="rounded border border-border bg-bg p-2">
            <div className="text-[10px] tracking-wide text-fg-muted">{t}</div>
            <div className="font-mono text-lg text-fg">{v}</div>
            <div className="text-[10px] text-fg-dim">{d}</div>
          </div>
        ))}
      </div>
      <div className="h-48">
        <ResponsiveContainer>
          <BarChart data={r.righe} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <XAxis dataKey="size" tickFormatter={(k) => `×${k}`} stroke="#52525b" fontSize={10} tickLine={false} />
            <YAxis stroke="#52525b" fontSize={10} tickLine={false} width={40} tickFormatter={(v) => `${v}%`} />
            <Tooltip contentStyle={{ background: "#111113", border: "1px solid #2a2a30", fontSize: 11 }}
                     formatter={(v: number) => pc(v)} labelFormatter={(k) => `×${k}`} />
            <ReferenceLine y={rischio} stroke="#f59e0b" strokeDasharray="4 3" label={{ value: `il tuo limite ${rischio}%`, fill: "#f59e0b", fontSize: 10, position: "insideTopRight" }} />
            <Bar dataKey="rischio" isAnimationActive={false}>
              {r.righe.map((x) => <Cell key={x.size} fill={x.rischio <= rischio ? "#4ade80" : "#f87171"} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Tabella testa={["SIZE", "MICRO INSIEME (AL MASSIMO)", "ROVINA", "12 MESI TIPICI", "CASO BRUTTO (1 SU 20)", "CASO BUONO (1 SU 20)", "CHIUDE IN PERDITA", "DRAWDOWN PEGGIORE TIPICO", "MARGINE DEL GIORNO"]}>
        {r.righe.map((x) => (
          <tr key={x.size} className={cn(x.size === r.size_sicura && "bg-bg-elevated")}>
            <td className="font-mono">×{x.size}</td>
            <td className="text-right font-mono">{x.micro}</td>
            <td className={cn("text-right font-mono", x.rischio <= rischio ? "text-green-400" : "text-red-400")}>{pc(x.rischio)}</td>
            <td className="text-right font-mono">{usd(x.tipico)}</td>
            <td className="text-right font-mono text-red-400">{usd(x.cattivo)}</td>
            <td className="text-right font-mono text-green-400">{usd(x.buono)}</td>
            <td className="text-right font-mono">{pc(x.giu)}</td>
            <td className="text-right font-mono">{usd(x.dd_tipico)}</td>
            <td className="text-right font-mono">{usd(x.margine)}</td>
          </tr>
        ))}
      </Tabella>
    </div>
  );
}
