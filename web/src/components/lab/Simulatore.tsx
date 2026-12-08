// Il simulatore delle prop (lab/simulatore.py): scegli le strategie (un report ciascuna: l'OOS se c'è), i micro,
// le prop e una finestra; il Lab fa girare book_sim (e funded_sim, se chiesto) in background e salva il
// risultato. Non è un verdetto: non cambia niente delle strategie.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, quando, type PropSim, type Simulazione, type Strategia } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Bottone, Campo, Nota, Pannello, Scelta, Tabella } from "../gex/ui";

const usd = (x: number | null | undefined) =>
  x == null ? "—" : `${x < 0 ? "−" : ""}$${Math.abs(x).toLocaleString("it-IT", { maximumFractionDigits: 0 })}`;
const pc = (x: number, d = 1) => `${x.toFixed(d)}%`;
const input = "rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none";
const STATO_SIM: Record<string, string> = { fatta: "text-green-400", errore: "text-red-400", "in corso": "text-accent", "in coda": "text-fg-muted" };

type Scelta_ = { fase: "oos" | "is"; micro: string };

export function Simulatore(p: { aperta?: number | null; setAperta?: (id: number | null) => void }) {
  const [interna, setInterna] = useState<number | null>(null);
  const aperta = p.setAperta ? (p.aperta ?? null) : interna;
  const setAperta = p.setAperta ?? setInterna;
  return (
    <div className="space-y-4">
      <Modulo onFatta={setAperta} />
      <Elenco aperta={aperta} apri={setAperta} />
      {aperta !== null && <Risultato id={aperta} />}
    </div>
  );
}

function Modulo({ onFatta }: { onFatta: (id: number) => void }) {
  const qc = useQueryClient();
  const st = useQuery({ queryKey: ["lab-strategie"], queryFn: lab.strategie });
  const pe = useQuery({ queryKey: ["lab-imp", "prop_eval", undefined], queryFn: () => lab.impostazione("prop_eval") });
  const pf = useQuery({ queryKey: ["lab-imp", "prop_funded", undefined], queryFn: () => lab.impostazione("prop_funded") });
  const vp = useQuery({ queryKey: ["lab-imp", "verifica_prop", undefined], queryFn: () => lab.impostazione("verifica_prop") });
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

  const programmi = (pe.data?.corpo.programmi ?? {}) as Record<string, { nome: string }>;
  const sezioni = Object.keys((pf.data?.corpo.programmi ?? {}) as Record<string, unknown>);
  const propDefault = ((vp.data?.corpo.gate_marginale ?? {}) as { prop?: string }).prop;
  const props = prop ?? (propDefault ? [propDefault] : []);
  // le versioni con un report IS o OOS; prima le vive, poi per strategia
  const conReport = useMemo(() => (st.data?.strategie ?? [])
    .filter((s) => s.numeri?.oos?.n || s.numeri?.is?.n)
    .sort((a, b) => Number(!!a.uccisa) - Number(!!b.uccisa) || a.slug.localeCompare(b.slug)), [st.data]);
  const viste = conReport.filter((s) => !cerca || s.slug.includes(cerca.toLowerCase()) || s.titolo.toLowerCase().includes(cerca.toLowerCase()));
  const scelti = conReport.filter((s) => scelte[s.slug]);

  const attiva = (s: Strategia) => setScelte((x) => {
    const n = { ...x };
    if (n[s.slug]) delete n[s.slug];
    else n[s.slug] = { fase: s.numeri?.oos?.n ? "oos" : "is", micro: "0,1,2" };
    return n;
  });
  const corpo = () => ({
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
    <Pannello titolo="SIMULATORE DELLE PROP · scegli le strategie, i micro, le prop">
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
                <span className="ml-auto font-mono text-[10px] text-fg-dim">
                  {s.numeri?.oos?.n ? `OOS ${s.numeri.oos.n} trade · PF ${s.numeri.oos.pf?.toFixed(2) ?? "—"}` : `IS ${s.numeri?.is?.n} trade`}
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          {scelti.length > 0 && (
            <Tabella testa={["STRATEGIA", "REPORT", "MICRO (griglia)"]}>
              {scelti.map((s) => (
                <tr key={s.slug}>
                  <td className="font-mono">{s.slug}</td>
                  <td>
                    <Scelta value={scelte[s.slug].fase} onChange={(e) => setScelte((x) => ({ ...x, [s.slug]: { ...x[s.slug], fase: e.target.value as "oos" | "is" } }))}>
                      {s.numeri?.oos?.n ? <option value="oos">OOS ({s.numeri.oos.dal} → {s.numeri.oos.al})</option> : null}
                      {s.numeri?.is?.n ? <option value="is">IS ({s.numeri.is.dal} → {s.numeri.is.al})</option> : null}
                    </Scelta>
                  </td>
                  <td><input value={scelte[s.slug].micro} onChange={(e) => setScelte((x) => ({ ...x, [s.slug]: { ...x[s.slug], micro: e.target.value } }))}
                    className={cn(input, "w-24")} /></td>
                </tr>
              ))}
            </Tabella>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <Campo etichetta="combinazioni (al posto della griglia)">
              <input value={combo} onChange={(e) => setCombo(e.target.value)} placeholder="2/1/1, 1/1/1" className={cn(input, "w-40")} />
            </Campo>
            <Campo etichetta="dal"><input type="date" value={dal} onChange={(e) => setDal(e.target.value)} className={input} /></Campo>
            <Campo etichetta="al"><input type="date" value={al} onChange={(e) => setAl(e.target.value)} className={input} /></Campo>
            <Campo etichetta="simulazioni">
              <Scelta value={nSim} onChange={(e) => setNSim(Number(e.target.value))}>
                {[2000, 10000, 20000].map((n) => <option key={n} value={n}>{n.toLocaleString("it-IT")}</option>)}
              </Scelta>
            </Campo>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {Object.entries(programmi).map(([k, p]) => (
              <label key={k} className="flex items-center gap-1 text-xs">
                <input type="checkbox" checked={props.includes(k)}
                  onChange={() => setProp(props.includes(k) ? props.filter((x) => x !== k) : [...props, k])} />
                {p.nome}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex items-center gap-1 text-xs">
              <input type="checkbox" checked={funded} onChange={() => setFunded(!funded)} /> anche il conto funded (EV dei payout)
            </label>
            {funded && (
              <Scelta value={sezione} onChange={(e) => setSezione(e.target.value)}>
                {sezioni.map((x) => <option key={x} value={x}>{x}</option>)}
              </Scelta>
            )}
            <input value={titolo} onChange={(e) => setTitolo(e.target.value)} placeholder="titolo (facoltativo)" className={cn(input, "w-56")} />
            <Bottone primo disabled={!scelti.length || !props.length || m.isPending} onClick={() => m.mutate()}>SIMULA</Bottone>
          </div>
          <Avvisi testi={[m.isError ? (m.error as Error).message : null]} />
          <Nota>Senza combinazioni si prova la griglia: tutti i micro di ciascuna, almeno una accesa. Le size scelte guardando
            queste tabelle sono scelte sugli stessi dati: il pass rate vero sarà più basso.</Nota>
        </div>
      </div>
    </Pannello>
  );
}

function Elenco({ aperta, apri }: { aperta: number | null; apri: (id: number) => void }) {
  const q = useQuery({
    queryKey: ["lab-sim"], queryFn: lab.simulazioni,
    refetchInterval: (x) => (x.state.data?.simulazioni.some((s) => s.stato === "in coda" || s.stato === "in corso") ? 3000 : 30000),
  });
  const el = q.data?.simulazioni ?? [];
  if (!el.length) return null;
  return (
    <Pannello titolo="SIMULAZIONI">
      <Tabella testa={["#", "TITOLO", "STATO", "CHIESTA", "DURATA"]}>
        {el.map((s) => (
          <tr key={s.id} onClick={() => apri(s.id)} className={cn("cursor-pointer hover:bg-bg-elevated", s.id === aperta && "bg-bg-elevated")}>
            <td className="font-mono">{s.id}</td><td>{s.titolo}</td>
            <td className={cn("font-mono", STATO_SIM[s.stato])}>{s.stato}</td>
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
        {s.richiesta.strategie.map((p) => <div key={p.nome}><span className="font-mono text-fg">{p.nome}</span>: {p.nome_file} ({p.fase.toUpperCase()})</div>)}
        <div>{s.richiesta.n_sim.toLocaleString("it-IT")} simulazioni per combinazione · prop_eval v{s.prop_eval_versione}
          {s.richiesta.dal || s.richiesta.al ? ` · finestra ${s.richiesta.dal ?? "inizio"} → ${s.richiesta.al ?? "fine"}` : ""}</div>
      </div>
      <Avvisi testi={[...s.richiesta.avvisi, s.errore]} />
      {!r && s.stato !== "errore" && <p className="text-xs text-accent">{s.stato}…</p>}
      {r?.correlazioni && (
        <div className="mb-3 font-mono text-[11px] text-fg-muted">
          correlazione del P&L giornaliero: {r.correlazioni.map((c) => `${c.a}/${c.b} ${c.r.toFixed(2)}`).join(" · ")}
        </div>
      )}
      {r && Object.entries(r.prop).map(([k, p]) => <TabellaProp key={k} p={p} nomi={s.richiesta.strategie.map((x) => x.nome)} />)}
      {r?.funded && <Funded f={r.funded} />}
      {r && <Nota>Pass rate iid: giorni ricampionati con reimmissione (tentativi indipendenti); contiguo: finestre vere dello
        storico; edge zero: gli stessi trade senza la media (quanto viene dalla fortuna). gg = giorni mediani al pass;
        $/funded = prezzo dell'eval / pass rate + attivazione. I giorni sono feriali, anche senza trade: la scadenza di
        una prop è di calendario. Le simulazioni prima dell'8/12/2026 contavano solo i giorni con trade, e per le
        strategie che operano poco erano ottimiste. Non è un verdetto.</Nota>}
    </Pannello>
  );
}

function TabellaProp({ p, nomi }: { p: PropSim; nomi: string[] }) {
  const migliore = Math.max(...p.righe.map((x) => x.iid));
  return (
    <div className="mb-4">
      <div className="mb-1 text-xs text-fg">
        {p.nome} <span className="text-fg-muted">· {p.giorni} {p.calendario === "feriali" ? "feriali" : "giorni con trade"} {p.dal} → {p.al} · {usd(p.costo_tentativo)} a tentativo
          · DLL {usd(p.dll)} · automazione {p.automazione}{p.max_micro ? ` · max ${p.max_micro} micro` : ""}</span>
      </div>
      <Tabella testa={[nomi.join(" / "), "NETTO", "t", "MAX DD", "GIORNO PEGGIORE", "PASS IID (95%)", "CONTIGUO", "EDGE 0", "GG", "$/FUNDED", ""]}>
        {p.righe.map((x) => (
          <tr key={x.micro.join("/")} className={cn(x.iid === migliore && "bg-bg-elevated")}>
            <td className="font-mono text-fg">{x.micro.join(" / ")}</td>
            <td className={cn("text-right font-mono", x.net >= 0 ? "text-green-400" : "text-red-400")}>{usd(x.net)}</td>
            <td className="text-right font-mono">{x.t.toFixed(2)}</td>
            <td className="text-right font-mono">{usd(x.dd)}</td>
            <td className={cn("text-right font-mono", x.oltre_dll && "text-red-400")}>{usd(x.peggiore)}</td>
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

function Funded({ f }: { f: NonNullable<NonNullable<Simulazione["risultato"]>["funded"]> }) {
  return (
    <div className="mb-4">
      <div className="mb-1 text-xs text-fg">
        FUNDED {f.nome} <span className="text-fg-muted">· split {(100 * f.split).toFixed(0)}% · {f.orizzonte_giorni} {f.calendario === "feriali" ? "feriali" : "giorni con trade"} ·
          EV = $ incassati dal trader per conto, con la soglia di payout migliore</span>
      </div>
      <Tabella testa={["MICRO", "PASS EVAL", "SOGLIA", "EV", "MEDIANA", "≥1 PAYOUT", "BRUCIATI", "TUTTI I PAYOUT", "1° PAYOUT (GG)", "EV A TENTATIVO"]}>
        {f.righe.map((x) => (
          <tr key={x.micro.join("/")}>
            <td className="font-mono text-fg">{x.micro.join(" / ")}</td>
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
    </div>
  );
}
