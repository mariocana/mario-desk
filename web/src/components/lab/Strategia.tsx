// La pagina di una versione (dal 02/12/2026 senza stato di giudizio: passo e ferma; dove gira, e se è tolta, lo
// dicono il tab Simulatore; "chiusa" vale solo per le idee): riepilogo, i numeri (come il "representative run" del Lab Terminal: IS e
// OOS, anno per anno, equity), documenti, codice, report, run del motore, giudizi e verbali, cronologia.
import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { eIdea, lab, quando, type DettaglioStrategia, type Giudizio, type Numeri, type Robustezza, type Run } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Bottone, Campo, Dati, Nota, Pannello, Scelta, Tabella, Stato, type ToniStato, ApriRiga } from "../gex/ui";
import { Equity } from "./Equity";
import { Verdetti } from "./Strategie";
import { VerificaProp } from "./VerificaProp";

const pre = "max-h-[420px] overflow-auto whitespace-pre-wrap rounded border border-border bg-bg p-3 font-mono text-[11px] leading-relaxed text-fg scrollbar-thin";
const num = (x: unknown, d = 2) => (typeof x === "number" ? x.toLocaleString("it-IT", { maximumFractionDigits: d }) : "—");

export function StrategiaVista({ slug, apri, indietro }: { slug: string; apri: (s: string) => void; indietro: () => void }) {
  const q = useQuery({ queryKey: ["lab-strategia", slug], queryFn: () => lab.strategia(slug) });
  const s = q.data;
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <Bottone onClick={indietro}>← Strategie</Bottone>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold">
            {s ? <>{s.versione.strategia_titolo} <span className="text-accent">· versione {s.versione.nome}</span></> : slug}
          </h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
            <span className="font-mono">{slug}</span>
            {s && (eIdea(s) && s.uccisa
              ? <Stato tono="problema">chiusa al passo {s.uccisa.passo} il {quando(s.uccisa.ts)}</Stato>
              : <span>passo {s.passo}</span>)}
            {s && s.ferma.length > 0 && <Stato tono="attenzione">ferma: la replica MultiCharts di {s.ferma.join(", ")} non regge</Stato>}
            {s && <Verdetti s={s} />}
          </p>
        </div>
      </header>
      <Avvisi testi={[q.isError ? (q.error as Error).message : null]} />
      <OosInterrotto slug={slug} />
      {s && (
        <>
          <Dati voci={[
            [s.titolo, "titolo", true], [s.passo, "passo più avanti"], [s.mercato ?? "—", "mercato"], [s.orizzonte ?? "—", "orizzonte"],
            [s.catena, "catena"],
            [s.madre ? <button className="text-accent" onClick={() => apri(s.madre!)}>{s.madre}</button> : "—", "madre"],
            [s.perimetro_versione ? `v${s.perimetro_versione}` : "—", "perimetro alla nascita"],
          ]} />
          <Indice voci={[["versione", "Versione"], ...(eIdea(s) ? [["motore", "Motore"] as [string, string]] : []), ["numeri", "Numeri"], ["prop", "Via A e book"],
            ...(s.numeri?.is?.n ? [["robustezza", "Robustezza"] as [string, string]] : []), ["documenti", "Documenti"], ["codice", "Codice"],
            ["report", "Report"], ["run", "Run"], ["giudizi", "Giudizi"], ["cronologia", "Cronologia"]]} />
          <Sezione id="versione"><VersioneVista s={s} apri={apri} /></Sezione>
          {eIdea(s) && <Sezione id="motore"><MotoreIdea s={s} /></Sezione>}
          <Sezione id="numeri"><NumeriVista s={s} /></Sezione>
          <Sezione id="prop"><VerificaProp slug={slug} /></Sezione>
          {s.numeri?.is?.n ? <Sezione id="robustezza"><RobustezzaVista slug={slug} /></Sezione> : null}
          <Sezione id="documenti"><Documenti s={s} /></Sezione>
          <Sezione id="codice"><CodiceVista s={s} /></Sezione>
          <Sezione id="report"><Reports s={s} /></Sezione>
          <Sezione id="run"><Runs key={slug} slug={slug} /></Sezione>
          <Sezione id="giudizi"><Giudizi s={s} /></Sezione>
          <Sezione id="cronologia"><Cronologia s={s} /></Sezione>
        </>
      )}
    </div>
  );
}

// La versione: di quale strategia, le sorelle, il grafico e gli input (dal report rappresentativo). Nome, sessione
// e fuso non stanno nei report: li scrive Mario, e ogni modifica è una riga nuova
// Gli export di MultiCharts a colpo d'occhio (09/12/2026): per IS e OOS la replica ok (verde), non ok (rosso),
// l'export caricato ma la replica non ancora fatta (ambra), o l'export che manca (grigio). Lo S1 non serve
// (28/12/2026): compare solo se c'è già una sua replica o un suo report, e non ok toglie il verde.
// L'indice delle sezioni della pagina: resta in alto mentre si scorre, un clic porta alla sezione (bottoni, non link:
// l'hash è già la strada del desk, #lab/s/<slug>).
function Indice({ voci }: { voci: [string, string][] }) {
  return (
    <nav aria-label="In questa pagina" className="sticky top-0 z-10 -mx-4 flex flex-wrap gap-2 border-b border-border bg-bg/95 px-4 py-2 backdrop-blur">
      {voci.map(([id, nome]) => (
        <button key={id} type="button" onClick={() => document.getElementById(`lab-${id}`)?.scrollIntoView({ behavior: "smooth" })}
           className="rounded-full border border-border-strong px-3 py-1.5 font-mono text-xs text-fg-muted hover:border-accent hover:text-accent">
          {nome}
        </button>
      ))}
    </nav>
  );
}

function Sezione({ id, children }: { id: string; children: ReactNode }) {
  return <div id={`lab-${id}`} className="scroll-mt-16">{children}</div>;
}

function ReplicaMC({ s }: { s: DettaglioStrategia }) {
  const caricati = new Set((s.report ?? []).filter((r) => r.fonte === "mc").map((r) => r.fase));
  const conS1 = !!s.repliche.s1 || caricati.has("s1");
  const fasi: [string, string][] = [...(conS1 ? [["s1", "S1"] as [string, string]] : []), ["is", "IS"], ["oos", "OOS"]];
  const stati = fasi.map(([f, nome]) => {
    const e = s.repliche[f];
    return e === "ok" ? { f, nome, segno: "✓", testo: "replica ok", c: "border-green-500/60 bg-green-500/15 text-green-300" }
      : e === "non ok" ? { f, nome, segno: "✗", testo: "replica non ok", c: "border-red-500/60 bg-red-500/15 text-red-300" }
      : caricati.has(f) ? { f, nome, segno: "…", testo: "caricato, replica da fare", c: "border-amber-500/60 bg-amber-500/15 text-amber-300" }
      : { f, nome, segno: "—", testo: "export da caricare", c: "border-border bg-bg text-fg-muted" };
  });
  const tutte = stati.filter((x) => x.f !== "s1").every((x) => x.segno === "✓") && s.repliche.s1 !== "non ok";
  return (
    <div className={cn("flex flex-wrap items-center gap-3 rounded-md border-2 p-3",
      tutte ? "border-green-500/50" : "border-amber-500/50")}>
      <span className="font-mono text-sm font-semibold text-fg">REPLICA MULTICHARTS</span>
      {stati.map((x) => (
        <span key={x.f} className={cn("rounded border px-3 py-1.5 font-mono text-sm font-semibold", x.c)}>
          {x.nome} {x.segno} <span className="text-xs font-normal opacity-80">{x.testo}</span>
        </span>
      ))}
    </div>
  );
}

function VersioneVista({ s, apri }: { s: DettaglioStrategia; apri: (slug: string) => void }) {
  const qc = useQueryClient();
  const v = s.versione;
  const [modifica, setModifica] = useState(false);
  const [f, setF] = useState({ nome: "", sessione: "", fuso: "", nota: "" });
  const salva = useMutation({
    mutationFn: () => lab.scheda(s.slug, f),
    onSuccess: () => { setModifica(false); qc.invalidateQueries({ queryKey: ["lab-strategia"] }); qc.invalidateQueries({ queryKey: ["lab-strategie"] }); },
  });
  const inizia = () => { setF({ nome: v.scheda?.nome ?? v.nome, sessione: v.grafico.sessione ?? "", fuso: v.grafico.fuso ?? "", nota: "" }); setModifica(true); };
  const input = Object.entries(v.input);
  const campo = "rounded border border-border bg-bg px-2 py-1 text-xs focus:border-accent focus:outline-none";
  return (
    <Pannello titolo={<span>VERSIONE <span className="text-fg-dim">· {v.strategia_titolo}</span></span>}>
      <div className="mb-3 flex flex-wrap items-center gap-1">
        <span className="mr-1 text-[11px] text-fg-dim">versioni della strategia:</span>
        {(v.versioni ?? []).map((x) => (
          <button key={x.slug} onClick={() => x.slug !== s.slug && apri(x.slug)}
            className={cn("rounded border px-2 py-0.5 font-mono text-[11px]",
              x.slug === s.slug ? "border-accent bg-bg-elevated text-fg" : "border-border text-fg-muted hover:text-fg")}>
            {x.nome}
          </button>
        ))}
        {!modifica && <Bottone className="ml-auto" onClick={inizia}>Modifica nome e grafico</Bottone>}
      </div>
      {modifica ? (
        <div className="mb-3 space-y-2">
          <div className="flex flex-wrap items-end gap-2">
            <Campo etichetta="nome della versione"><input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} className={cn(campo, "w-32")} /></Campo>
            <Campo etichetta="sessione del grafico"><input value={f.sessione} onChange={(e) => setF({ ...f, sessione: e.target.value })} placeholder="RTH, Globex, 24/7" className={cn(campo, "w-56")} /></Campo>
            <Campo etichetta="fuso del grafico"><input value={f.fuso} onChange={(e) => setF({ ...f, fuso: e.target.value })} placeholder="Exchange (CT)" className={cn(campo, "w-56")} /></Campo>
            <Campo etichetta="nota"><input value={f.nota} onChange={(e) => setF({ ...f, nota: e.target.value })} className={cn(campo, "w-64")} /></Campo>
            <Bottone primo disabled={salva.isPending} onClick={() => salva.mutate()}>Salva</Bottone>
            <Bottone onClick={() => setModifica(false)}>Annulla</Bottone>
          </div>
          <Avvisi testi={[salva.isError ? (salva.error as Error).message : null]} />
        </div>
      ) : (
        <Dati voci={[
          [v.grafico.simbolo ?? "—", "simbolo"], [v.grafico.timeframe ?? "—", "timeframe"],
          [v.grafico.sessione ?? <span className="text-amber-400">da scrivere</span>, "sessione"],
          [v.grafico.fuso ?? <span className="text-amber-400">da scrivere</span>, "fuso"],
          [v.scheda ? `${v.scheda.autore} · ${quando(v.scheda.creata_il)}` : "—", "scheda"],
        ]} />
      )}
      {input.length > 0 ? (
        <>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono text-[11px] sm:grid-cols-3 lg:grid-cols-4">
            {input.map(([k, x]) => <div key={k} className="flex justify-between gap-2 border-b border-border/50"><span className="text-fg-muted">{k}</span><span className="text-fg">{x}</span></div>)}
          </div>
        </>
      ) : <Nota>Nessun report: gli input arrivano col primo report di questa versione.</Nota>}
    </Pannello>
  );
}

const FASE_NOME: Record<string, string> = { s1: "S1 · 100 giorni", is: "IN-SAMPLE", oos: "OUT-OF-SAMPLE", misura: "MISURA · in-sample del perimetro" };
const usd = (x: number | null | undefined) => (x == null ? "—" : `${x < 0 ? "−" : ""}$${Math.abs(x).toLocaleString("it-IT", { maximumFractionDigits: 0 })}`);

// La robustezza (fase 6, 09/12/2026): gli 11 controlli, solo sull'IS. Informativa: senza le soglie nel perimetro
// (blocco "robustezza") i numeri senza esito; non ferma la prova d'ingresso.
function RobustezzaVista({ slug }: { slug: string }) {
  const q = useQuery({ queryKey: ["lab-robustezza", slug], queryFn: () => lab.robustezza(slug), retry: false });
  const r = q.data;
  const usd = (x: number | null | undefined) => (x == null ? "—" : `${x < 0 ? "−" : ""}$${Math.abs(Math.round(x)).toLocaleString("it-IT")}`);
  const valore = (k: string, gr = false) => (gr ? r?.griglia?.esiti_griglia?.[k] : r?.esiti?.[k]);
  const esito = (k: string, gr = false) => {
    const e = valore(k, gr);
    return e == null ? <span className="text-fg-dim">—</span> : e ? <Stato tono="ok">passa</Stato> : <Stato tono="problema">non passa</Stato>;
  };
  if (q.isError) return <Pannello titolo="ROBUSTEZZA"><p className="text-xs text-fg-dim">{(q.error as Error).message}</p></Pannello>;
  if (!r) return null;
  const pos = r.anni.filter((a) => a.netto > 0).length;
  const g = r.griglia;
  const righe: [string, ReactNode, string, ReactNode][] = [
    ["1 · costi ×2", <>{usd(r.costi_x2.netto)} · t {num(r.costi_x2.t)}</>, "ancora in guadagno con commissioni e slippage raddoppiati", esito("costi_x2")],
    ["2 · costi ×4", <>{usd(r.costi_x4.netto)} · t {num(r.costi_x4.t)}</>, "da vedere: quanto margine sui costi", esito("costi_x4")],
    [`3 · senza i ${r.senza_migliori.tolti} trade migliori`, <>PF {num(r.senza_migliori.pf)} · {usd(r.senza_migliori.netto)}</>, "profit factor senza le code", esito("senza_migliori")],
    ["4 · permutazione del segno", <>p {num(r.permutazione.p, 4)}</>, `${r.permutazione.permutazioni.toLocaleString("it-IT")} volte il segno dei trade a caso: quante fanno almeno il netto vero`, esito("permutazione")],
    ["5 · anni dell'IS", <>{pos} su {r.anni.length} in guadagno</>, r.anni.map((a) => `${a.anno} ${usd(a.netto)}`).join(" · "), esito("anni")],
    ["6 · DSR", <>{num(r.dsr.dsr, 3)}</>, `Sharpe per trade ${num(r.dsr.sharpe, 3)} contro ${num(r.dsr.sharpe_caso, 3)} atteso dal caso dopo ${r.dsr.prove} ${r.dsr.prove === 1 ? "prova" : "prove"} (le versioni della famiglia${g ? " × i punti della griglia" : ""})`, esito("dsr")],
    ["7 · parametri vicini", g ? <>{g.vicini.quota == null ? "—" : `${num(100 * g.vicini.quota, 0)}%`} di {g.vicini.n} in guadagno</> : "—", g ? "i punti della griglia accanto a quello della SPEC" : "serve la griglia", esito("vicini", true)],
    ["8 · griglia in guadagno", g ? <>{num(100 * g.quota_in_guadagno, 0)}% di {g.punti}</> : "—", g ? "la heatmap: quanta griglia guadagna" : "serve la griglia", esito("griglia", true)],
    ["9 · walk-forward anno per anno", g?.wf ? <>{g.wf.quota_anni == null ? "—" : `${num(100 * g.wf.quota_anni, 0)}%`} degli anni</> : "—", g ? "ogni anno con i parametri migliori degli anni prima, dentro l'IS" : "serve la griglia", esito("wf", true)],
    ["10 · segmenti del walk-forward in fila", g?.wf ? <>{usd(g.wf.netto)} · t {num(g.wf.t)}</> : "—", g ? "pseudo-OOS dentro l'IS, non è l'OOS vero" : "serve la griglia", esito("wf_fila", true)],
    ["11 · PBO", g ? <>{num(g.pbo, 2)}</> : "—", g ? "probabilità che il migliore della griglia sia sotto la mediana fuori campione" : "serve la griglia", esito("pbo", true)],
  ];
  const diversa = g && r.is_spec_versione != null && g.spec_versione !== r.is_spec_versione;
  // la striscia degli 11 controlli: ● passa, ▲ non passa, ○ senza esito (o senza griglia)
  const chiavi: [string, boolean][] = [["costi_x2", false], ["costi_x4", false], ["senza_migliori", false], ["permutazione", false],
    ["anni", false], ["dsr", false], ["vicini", true], ["griglia", true], ["wf", true], ["wf_fila", true], ["pbo", true]];
  const striscia = chiavi.map(([k, gr]) => valore(k, gr));
  const tabella = (rr: typeof righe) => (
    <Tabella testa={["CONTROLLO", "NUMERO", "COSA DICE", "ESITO"]}>
      {rr.map(([c, v, d, e]) => (
        <tr key={c}>
          <td className="whitespace-nowrap text-fg">{c}</td>
          <td className="whitespace-nowrap font-mono">{v}</td>
          <td className="text-xs text-fg-muted">{d}</td>
          <td className="text-right text-xs">{e}</td>
        </tr>
      ))}
    </Tabella>
  );
  return (
    <Pannello titolo={<span>ROBUSTEZZA <span className="text-fg-dim">· solo l'IS</span></span>}>
      <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-2">
        {r.esiti ? (
          <div>
            <div className="font-mono text-3xl font-semibold text-fg">{r.passati}<span className="text-lg text-fg-muted"> su {r.controlli}</span></div>
            <div className="text-xs text-fg-muted">controlli passati{!g && " (senza la griglia: 1-6)"} · informativa, non ferma la prova d'ingresso</div>
          </div>
        ) : <p className="text-xs text-fg-muted">Nessun esito: le soglie non sono nel perimetro (blocco «robustezza»). Sono solo i numeri.</p>}
        <ol aria-label="Gli 11 controlli" className="flex gap-1">
          {striscia.map((e, i) => (
            <li key={i} title={righe[i][0]} className={cn("flex h-8 w-8 items-center justify-center rounded font-mono text-[11px]",
              e == null ? "border border-dashed border-border-strong text-fg-dim" : e ? "bg-green-500/20 text-green-300" : "bg-red-500/20 text-red-300")}>
              {e == null ? i + 1 : e ? `${i + 1}✓` : `${i + 1}✗`}
            </li>
          ))}
        </ol>
      </div>
      <h4 className="mb-1 text-xs font-semibold text-fg">Sull'IS · controlli 1-6</h4>
      {tabella(righe.slice(0, 6))}
      <h4 className="mb-1 mt-4 text-xs font-semibold text-fg">Sulla griglia · controlli 7-11</h4>
      {tabella(righe.slice(6))}
      {r.avviso && <Nota>{r.avviso}</Nota>}
      {g && <Heatmap g={g} />}
      {g && <div className="mt-1 text-[11px] text-fg-muted">controlli 1-6 sull'IS della SPEC v{r.is_spec_versione ?? "?"} · griglia sul codice v{g.codice_versione}, SPEC v{g.spec_versione}</div>}
      {diversa && <Avvisi tono="attenzione" testi={[`La griglia è della SPEC v${g!.spec_versione}, l'IS dei controlli 1-6 della SPEC v${r.is_spec_versione}: sono due versioni diverse della regola.`]} />}
    </Pannello>
  );
}

// La heatmap della griglia: con un input una riga, con due una matrice, con di più l'elenco ordinato per netto
function Heatmap({ g }: { g: NonNullable<Robustezza["griglia"]> }) {
  const nomi = Object.keys(g.intervalli);
  const max = Math.max(1, ...g.heatmap.map((x) => Math.abs(x.netto)));
  const cella = (x?: { netto: number; t: number | null; p: Record<string, number> }) => {
    if (!x) return <td />;
    const spec = nomi.every((k) => x.p[k] === g.spec[k]);
    // blu se guadagna, arancio se perde (non rosso/verde: si distinguono anche senza i colori), più pieno quanto più grande
    const a = Math.min(0.85, 0.12 + (0.73 * Math.abs(x.netto)) / max);
    return (
      <td key={JSON.stringify(x.p)} title={`t ${x.t == null ? "—" : x.t.toFixed(2)}${spec ? " · il punto della SPEC" : ""}`}
          className={cn("text-right font-mono text-[11px] text-fg", spec && "outline outline-2 -outline-offset-2 outline-white")}
          style={{ background: x.netto >= 0 ? `rgba(96,165,250,${a})` : `rgba(251,146,60,${a})` }}>
        {spec && <span className="mr-1 text-[9px] font-semibold tracking-wide">SPEC</span>}
        {x.netto < 0 ? "−" : ""}{Math.abs(Math.round(x.netto)).toLocaleString("it-IT")}
      </td>
    );
  };
  const trova = (p: Record<string, number>) => g.heatmap.find((x) => nomi.every((k) => x.p[k] === p[k]));
  return (
    <div className="mt-3">
      <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
        <span>GRIGLIA · run #{g.run_id} · {g.punti} punti · netto IS per punto</span>
        <span className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-10 rounded-sm" style={{ background: "linear-gradient(90deg, rgba(251,146,60,.85), rgba(251,146,60,.12), rgba(96,165,250,.12), rgba(96,165,250,.85))" }} />
          perde · guadagna</span>
        <span><span className="rounded-sm px-1 outline outline-2 -outline-offset-2 outline-white">SPEC</span> il punto della SPEC</span>
      </div>
      {nomi.length === 1 && (
        <Tabella testa={[nomi[0], ...g.intervalli[nomi[0]].map(String)]}>
          <tr><td className="text-fg-muted">netto</td>{g.intervalli[nomi[0]].map((v) => cella(trova({ [nomi[0]]: v })))}</tr>
        </Tabella>
      )}
      {nomi.length === 2 && (
        <Tabella testa={[`${nomi[0]} \\ ${nomi[1]}`, ...g.intervalli[nomi[1]].map(String)]}>
          {g.intervalli[nomi[0]].map((a) => (
            <tr key={a}><td className="font-mono text-fg-muted">{a}</td>{g.intervalli[nomi[1]].map((b) => cella(trova({ [nomi[0]]: a, [nomi[1]]: b })))}</tr>
          ))}
        </Tabella>
      )}
      {nomi.length > 2 && (
        <Tabella testa={[...nomi, "NETTO", "t", "TRADE"]}>
          {[...g.heatmap].sort((x, y) => y.netto - x.netto).slice(0, 40).map((x) => (
            <tr key={JSON.stringify(x.p)} className={cn(nomi.every((k) => x.p[k] === g.spec[k]) && "bg-bg-elevated")}>
              {nomi.map((k) => <td key={k} className="font-mono">{x.p[k]}</td>)}
              <td className={cn("text-right font-mono", x.netto >= 0 ? "text-sky-300" : "text-orange-300")}>{x.netto < 0 ? "−" : ""}{Math.abs(Math.round(x.netto)).toLocaleString("it-IT")}</td>
              <td className="text-right font-mono">{x.t == null ? "—" : x.t.toFixed(2)}</td>
              <td className="text-right font-mono">{x.trade}</td>
            </tr>
          ))}
        </Tabella>
      )}
      {g.wf && (
        <div className="mt-2 text-[11px] text-fg-muted">
          Walk-forward dentro l'IS (pseudo-OOS, non l'OOS vero): {g.wf.anni.map((a) => `${a.anno} ${Math.round(a.netto).toLocaleString("it-IT")} $ con ${Object.entries(a.scelti).map(([k, v]) => `${k}=${v}`).join(", ")}`).join(" · ")}
        </div>
      )}
    </div>
  );
}

function NumeriVista({ s }: { s: DettaglioStrategia }) {
  const fasi = (["is", "oos"] as const).filter((f) => s.numeri?.[f]?.n);
  if (!fasi.length) return s.numeri?.s1?.n ? <BloccoS1 m={s.numeri.s1} nome={s.report?.find((r) => r.id === s.numeri!.s1!.report_id)?.nome_file} /> : null;
  return (
    <div className={cn("grid gap-4", fasi.length > 1 && "xl:grid-cols-2")}>
      {fasi.map((f) => <Blocco key={f} fase={f} m={s.numeri![f]!} nome={s.report?.find((r) => r.id === s.numeri![f]!.report_id)?.nome_file} />)}
    </div>
  );
}

// Lo S1 gira sugli ultimi giorni, che sono OOS: a video niente netto, PF, t, win rate, curva o P&L dei singoli
// trade. Restano quanti trade, il periodo, i lati, gli orari; i controlli della meccanica sono nei Giudizi. Si
// nasconde solo qui: file, dati e quello che legge il giudice non cambiano.
const S1_NASCOSTO = "nascosto: lo S1 gira su giorni che sono OOS";

function outputS1(testo: string) {
  const [misure, stage] = [testo.indexOf("\nMISURE"), testo.indexOf("STAGE 1")];
  if (misure < 0 || stage < 0) return "Testo nascosto: lo S1 gira su giorni che sono OOS.";
  const controlli = testo.slice(stage).split("\n").filter((r) => !r.includes("(uno stop o un target") && !r.includes("il valore e' lo stop"))
    .map((r) => r.replace(/\s+punti:.*$/, "")).join("\n");
  return `${testo.slice(0, misure)}\n\n${controlli}`;
}

function BloccoS1({ m, nome }: { m: Numeri; nome?: string }) {
  const r = useQuery({ queryKey: ["lab-report", m.report_id], queryFn: () => lab.report(m.report_id!), enabled: !!m.report_id });
  const tt = r.data?.trade ?? [];
  const ore = (xx: (string | null)[]) => xx.filter(Boolean).map((x) => x!.slice(11, 16)).sort();
  const [ingressi, uscite] = [ore(tt.map((t) => t.t_in)), ore(tt.map((t) => t.t_out))];
  const voce = (v: ReactNode, l: string) => <div><div className="font-mono text-base text-fg">{v}</div><div className="text-[10px] tracking-wide text-fg-dim">{l}</div></div>;
  return (
    <Pannello titolo={<span>{FASE_NOME.s1} <span className="text-fg-dim">· {nome ?? `report ${m.report_id}`} · {m.dal} → {m.al}</span></span>}>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {voce(m.n.toLocaleString("it-IT"), "N")}
        {voce(num(m.trade_al_giorno, 2), "TRADE/GIORNO")}
        {voce(r.data ? `${tt.filter((t) => t.lato > 0).length} / ${tt.filter((t) => t.lato < 0).length}` : "—", "LONG / SHORT")}
        {voce(ingressi.length ? `${ingressi[0]}–${ingressi.at(-1)}` : "—", "INGRESSI")}
        {voce(uscite.length ? `${uscite[0]}–${uscite.at(-1)}` : "—", "USCITE")}
        {voce(r.data ? tt.filter((t) => t.t_out && t.t_out.slice(0, 10) !== t.t_in.slice(0, 10)).length : "—", "A CAVALLO DI DUE DATE")}
      </div>
      <div className="mt-2 text-[11px] text-fg-muted">Risultati nascosti: lo S1 gira su giorni che sono OOS. I controlli della meccanica sono nei Giudizi.</div>
    </Pannello>
  );
}

function Blocco({ fase, m, nome, sotto, curva }: { fase: string; m: Numeri; nome?: string; sotto?: ReactNode; curva?: [string, number][] }) {
  const r = useQuery({ queryKey: ["lab-report", m.report_id], queryFn: () => lab.report(m.report_id!), enabled: !!m.report_id });
  const anni = Object.entries(m.anni ?? {});
  const max = Math.max(1, ...anni.map(([, v]) => Math.abs(v)));
  const voce = (v: ReactNode, l: string, c?: string) => (
    <div><div className={cn("font-mono text-base", c ?? "text-fg")}>{v}</div><div className="text-[10px] tracking-wide text-fg-dim">{l}</div></div>
  );
  return (
    <Pannello titolo={<span>{FASE_NOME[fase]} <span className="text-fg-dim">· {nome ?? `report ${m.report_id}`} · {m.dal} → {m.al}</span></span>}>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
        {voce(m.n.toLocaleString("it-IT"), "N")}
        {voce(num(m.pf, 2), "PF", (m.pf ?? 0) >= 1 ? "text-green-400" : "text-red-400")}
        {voce(m.win == null ? "—" : `${(m.win * 100).toFixed(1)}%`, "WIN")}
        {voce(num(m.rr, 2), "R:R")}
        {voce(num(m.t, 2), "t · MEDIA $", (m.t ?? 0) >= 2 ? "text-green-400" : (m.t ?? 0) > 0 ? "text-fg" : "text-red-400")}
        {voce(usd(m.netto), "NETTO", (m.netto ?? 0) >= 0 ? "text-green-400" : "text-red-400")}
        {voce(usd(m.max_dd), "MAX DD")}
        {voce(num(m.trade_al_giorno, 2), "TRADE/GIORNO")}
      </div>
      <div className="mt-2 text-[11px] text-fg-muted">
        media {usd(m.media)} a trade · giorno peggiore {usd(m.giorno_peggiore)} · 1 contratto, {fase === "misura" ? "costi del motore" : "costi del report"}
      </div>
      {m.migliori_tolti != null && fase !== "misura" && (
        <div className="mt-1 text-[11px] text-fg-muted" title="Le code: un t che regge solo grazie a pochi trade anomali non è un vantaggio. Nel perimetro v6 il t senza i migliori deve restare sopra zero.">
          senza i {m.migliori_tolti} trade migliori (1%): t{" "}
          <span className={cn("font-mono", (m.t_senza_migliori ?? -1) > 0 ? "text-fg" : "text-red-400")}>{num(m.t_senza_migliori, 2)}</span>
          {m.quota_netto_migliori != null && <> · quei trade fanno il <span className={cn("font-mono", m.quota_netto_migliori > 0.5 ? "text-amber-400" : "text-fg")}>{Math.round(m.quota_netto_migliori * 100)}%</span> del netto</>}
        </div>
      )}
      {sotto}
      {anni.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {anni.map(([a, v]) => (
            <div key={a} title={`${a}: ${usd(v)}`} className="min-w-[52px] rounded px-1.5 py-1 text-center font-mono text-[10px]"
              style={{ background: v >= 0 ? `rgba(34,197,94,${0.15 + 0.6 * Math.abs(v) / max})` : `rgba(239,68,68,${0.15 + 0.6 * Math.abs(v) / max})` }}>
              <div className="text-fg">{a}</div><div className="text-fg-muted">{usd(v)}</div>
            </div>
          ))}
        </div>
      )}
      {r.data?.trade && <div className="mt-3"><Equity trade={r.data.trade} /></div>}
      {curva?.length ? <div className="mt-3"><Equity trade={curva.map(([t, d], i) => ({ n: i + 1, t_in: t, profitto: d }))} /></div> : null}
    </Pannello>
  );
}

// L'idea (07/12/2026): i numeri delle run del motore a vista, come quelli di IS e OOS nel tab Simulatore. La misura
// ha gli stessi numeri del report (PF, netto, max DD, anno per anno; le run di prima no) più i suoi (errori standard,
// $ al giorno per micro) e le destinazioni di cui passa i minimi; la meccanica dice cosa fa, non se guadagna.
function MotoreIdea({ s }: { s: DettaglioStrategia }) {
  const q = useQuery({
    queryKey: ["lab-run", s.slug], queryFn: () => lab.run(s.slug),
    refetchInterval: (x) => (x.state.data?.run.some((r) => r.stato === "in coda" || r.stato === "in corso") ? 3000 : false),
  });
  const fatte = (q.data?.run ?? []).filter((r) => r.stato === "fatta" && r.metriche);
  const misura = fatte.filter((r) => r.tipo === "misura").at(-1);
  const mecc = fatte.filter((r) => r.tipo === "meccanica" && !r.metriche!.giorno).at(-1);
  if (!misura && !mecc) return null;
  return (
    <div className={cn("grid gap-4", misura && mecc && "xl:grid-cols-2")}>
      {misura && <Misura r={misura} s={s} />}
      {mecc && <Meccanica r={mecc} />}
    </div>
  );
}

// Accanto a «sopra i minimi» (28/12/2026): quante idee sono state misurate nello stesso mese e quante sono passate
// (lab/run.misurate_e_passate). Solo informazione: nessuna soglia cambia.
function Tentativi({ mese, provate, passate }: { mese: string; provate: number; passate: number }) {
  const quando = new Date(`${mese}-15T12:00:00Z`).toLocaleDateString("it-IT", { month: "long", year: "numeric" });
  return (
    <div title="Idee del Lab con almeno una misura finita in quel mese: ognuna conta una volta, anche se misurata più volte; una variante è un'idea a sé. Sopra i minimi: almeno una destinazione.">
      a {quando}: <span className="font-mono text-fg">{provate}</span> idee misurate,{" "}
      <span className="font-mono text-fg">{passate}</span> sopra i minimi. Con tanti tentativi qualcuna passa per caso.
    </div>
  );
}

function Misura({ r, s }: { r: Run; s: DettaglioStrategia }) {
  const m = r.metriche as Record<string, unknown> & { numeri?: Numeri };
  // la curva (un punto per trade) non è nell'elenco delle run: si legge la run intera solo se ce l'ha
  const una = useQuery({ queryKey: ["lab-run-una", r.id], queryFn: () => lab.runUna(r.id), enabled: !!m.curva_punti, staleTime: Infinity });
  const curva = (una.data?.metriche as { curva?: [string, number][] } | null)?.curva;
  const ev = s.cronologia.find((e) => e.kind === "measure" && e.run_id === r.id) as
    { sopra_per?: string[]; sotto_soglia?: string[]; da_guardare?: string[]; statistica?: string;
      nel_mese?: { mese: string; provate: number; passate: number } } | undefined;
  const t = (x: unknown) => num(x, 2);
  const soglie = ev && (ev.sopra_per
    ? (ev.sopra_per.length ? <span className="text-green-400">sopra i minimi di: {ev.sopra_per.join(", ")}</span>
      : <span className="text-red-400">sotto i minimi di ogni destinazione: {ev.sotto_soglia?.join("; ")}</span>)
    : (ev.sotto_soglia?.length ? <span className="text-red-400">sotto soglia: {ev.sotto_soglia.join("; ")}</span>
      : <span className="text-green-400">sopra soglia</span>));
  const es = typeof m.errori_standard === "number" ? m.errori_standard : null;
  const passa = ev?.sopra_per ? ev.sopra_per.length > 0 : ev ? !ev.sotto_soglia?.length : null;
  const grosso = (v: ReactNode, l: string, c?: string) => (
    <div><div className={cn("font-mono text-xl", c ?? "text-fg")}>{v}</div><div className="text-[10px] tracking-wide text-fg-dim">{l}</div></div>
  );
  // 08/12/2026: in grande la statistica che ha deciso la misura (l'evento measure lo dice: il t dal perimetro v6, gli
  // errori standard prima); l'altra resta, in piccolo, come diagnosi
  const colPassa = passa == null ? undefined : passa ? "text-green-400" : "text-red-400";
  const colT = (x: unknown) => (typeof x === "number" && x > 0 ? "text-fg" : "text-red-400");
  const decideT = ev?.statistica === "t";
  const sotto = (
    <div className="mt-2 space-y-1 text-[11px] text-fg-muted">
      <div className="mb-2 grid grid-cols-2 gap-3 rounded border border-border/60 p-2 sm:grid-cols-4">
        {decideT ? <>
          {grosso(t(m.t), "t · MEDIA PER TRADE (soglia)", colPassa)}
          {grosso(t(m.t_senza_migliori), `t SENZA I ${String(m.migliori_tolti ?? "")} MIGLIORI (sopra 0)`, colT(m.t_senza_migliori))}
          {grosso(num(m.trade, 0), "TRADE NELL'IS")}
        </> : <>
          {grosso(t(es), "ERRORI STANDARD · WIN RATE (soglia)", colPassa)}
          {grosso(`${(es ?? 0) >= 0 ? "+" : ""}${t(m.eccesso_pp)} pp`, "ECCESSO SUL CASO")}
          {grosso(m.null == null ? "—" : `${((m.null as number) * 100).toFixed(1)}%`, "IL CASO · 1/(1+R:R)")}
        </>}
        {grosso(`$${t(m.dollari_al_giorno_per_micro)}`, "AL GIORNO PER MICRO")}
      </div>
      {decideT ? (
        <div className="text-fg-dim">
          diagnosi, non soglia: errori standard <span className="font-mono text-fg-muted">{t(es)}</span> · eccesso sul caso{" "}
          <span className="font-mono text-fg-muted">{(es ?? 0) >= 0 ? "+" : ""}{t(m.eccesso_pp)}</span> pp · caso{" "}
          {m.null == null ? "—" : `${((m.null as number) * 100).toFixed(1)}%`}. Dicono da dove viene il vantaggio (quanti
          trade si vincono rispetto a vinto e perso medi); decide il t, che conta anche quanto è grande ogni trade.
        </div>
      ) : (
        <div className="text-fg-dim">
          misura con un perimetro fino al v5: decidevano gli errori standard = (win − caso) ÷ errore standard del win rate.
          Il t sopra è sulla media in dollari: conta anche quanto è grande ogni trade.
        </div>
      )}
      <div>
        media <span className="font-mono text-fg">${t(m.media_per_trade)}</span> a trade
        · {String(m.simbolo ?? "")}, ${t(m.commissione_per_lato)} a lato
        {m.slippage_tick_per_lato != null && <>, slippage {String(m.slippage_tick_per_lato)} tick a lato</>} · run #{r.id}
      </div>
      {soglie && <div>{soglie}</div>}
      {soglie && ev?.nel_mese && <Tentativi {...ev.nel_mese} />}
      {ev?.da_guardare?.length ? <div className="text-fg-dim">da guardare: {ev.da_guardare.join("; ")}</div> : null}
      {m.numeri?.n && !m.curva_punti ? <div className="text-fg-dim">la curva equity c'è dalle misure nuove: rimisura l'idea per vederla</div> : null}
    </div>
  );
  if (m.numeri?.n) return <Blocco fase="misura" m={m.numeri} nome={`run #${r.id}`} sotto={sotto} curva={curva} />;
  const voce = (v: ReactNode, l: string) => <div><div className="font-mono text-base text-fg">{v}</div><div className="text-[10px] tracking-wide text-fg-dim">{l}</div></div>;
  return (
    <Pannello titolo={<span>{FASE_NOME.misura} <span className="text-fg-dim">· run #{r.id} · {r.dal} → {r.al}</span></span>}>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
        {voce(num(m.trade, 0), "N")}
        {voce(t(m.t), "t · MEDIA $")}
        {voce(m.wr == null ? "—" : `${((m.wr as number) * 100).toFixed(1)}%`, "WIN")}
        {voce(t(m.rr), "R:R")}
        {voce(t(m.trade_al_giorno), "TRADE/GIORNO")}
        {voce(num(m.giorni, 0), "GIORNI")}
      </div>
      {sotto}
    </Pannello>
  );
}

function Meccanica({ r }: { r: Run }) {
  const m = r.metriche as Record<string, unknown>;
  const anni = Object.entries((m.per_anno ?? {}) as Record<string, number>);
  const max = Math.max(1, ...anni.map(([, v]) => v));
  const voce = (v: ReactNode, l: string) => <div><div className="font-mono text-base text-fg">{v}</div><div className="text-[10px] tracking-wide text-fg-dim">{l}</div></div>;
  const orari = ((m.ingressi_orari_piu_frequenti ?? []) as [string, number][]).map(([o, n]) => `${o} (${n})`).join(", ");
  return (
    <Pannello titolo={<span>MECCANICA <span className="text-fg-dim">· run #{r.id} · {r.dal} → {r.al}</span></span>}>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
        {voce(num(m.trade, 0), "TRADE")}
        {voce(`${num(m.long, 0)} / ${num(m.short, 0)}`, "LONG / SHORT")}
        {voce(`${num(m.giorni_con_trade, 0)} / ${num(m.giorni_di_mercato, 0)}`, "GIORNI CON TRADE")}
        {voce(num(m.massimo_in_un_giorno, 0), "MAX IN UN GIORNO")}
        {voce(`${m.ingresso_primo ?? "—"}–${m.ingresso_ultimo ?? "—"}`, "INGRESSI")}
        {voce(`${m.uscita_prima ?? "—"}–${m.uscita_ultima ?? "—"}`, "USCITE")}
      </div>
      <div className="mt-2 text-[11px] text-fg-muted">
        durata da {String(m.durata_piu_corta ?? "—")} a {String(m.durata_piu_lunga ?? "—")} · a cavallo di due date {num(m.a_cavallo_di_due_date, 0)}
        {orari && <> · ingressi più frequenti {orari}</>}
      </div>
      {anni.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {anni.map(([a, v]) => (
            <div key={a} title={`${a}: ${v} trade`} className="min-w-[52px] rounded px-1.5 py-1 text-center font-mono text-[10px]"
              style={{ background: `rgba(96,165,250,${0.15 + 0.5 * v / max})` }}>
              <div className="text-fg">{a}</div><div className="text-fg-muted">{v}</div>
            </div>
          ))}
        </div>
      )}
    </Pannello>
  );
}

// In live la mette Mario, solo se una verifica è passata; e la toglie quando vuole (per esempio se cambia il book)
function Documenti({ s }: { s: DettaglioStrategia }) {
  const tipi = Object.keys(s.documenti);
  const [tipo, setTipo] = useState(tipi.includes("spec") ? "spec" : tipi[0]);
  const versioni = s.documenti[tipo] ?? [];
  const [v, setV] = useState<number | undefined>();
  const d = useQuery({ queryKey: ["lab-doc", s.slug, tipo, v], queryFn: () => lab.documento(s.slug, tipo, v), enabled: !!tipo });
  if (!tipi.length) return <Pannello titolo="DOCUMENTI"><p className="text-xs text-fg-dim">Nessun documento.</p></Pannello>;
  return (
    <Pannello titolo="DOCUMENTI">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {tipi.map((t) => (
          <Bottone key={t} primo={t === tipo} onClick={() => { setTipo(t); setV(undefined); }}>{t.toUpperCase()} · {s.documenti[t].length}</Bottone>
        ))}
        <Scelta value={v ?? ""} onChange={(e) => setV(e.target.value ? Number(e.target.value) : undefined)} className="ml-auto">
          <option value="">ultima versione</option>
          {versioni.map((x) => <option key={x.versione} value={x.versione}>v{x.versione} · {quando(x.creato_il)} · {x.autore}</option>)}
        </Scelta>
      </div>
      {d.data && (
        <>
          <div className="mb-1 text-[11px] text-fg-muted">
            v{d.data.versione} · {d.data.autore} · {quando(d.data.creato_il)}
            {tipo === "spec" && (d.data.bloccata_il
              ? <span className="text-green-400"> · bloccata il {quando(d.data.bloccata_il)} (pre-registrata)</span>
              : <span className="text-amber-400"> · non bloccata</span>)}
          </div>
          <pre className={pre}>{d.data.testo}</pre>
        </>
      )}
    </Pannello>
  );
}

function CodiceVista({ s }: { s: DettaglioStrategia }) {
  const lingue = Object.keys(s.codice);
  const [ling, setLing] = useState(lingue[0]);
  const k = useQuery({ queryKey: ["lab-codice", s.slug, ling], queryFn: () => lab.codice(s.slug, ling), enabled: !!ling });
  if (!lingue.length) return null;
  return (
    <Pannello titolo="CODICE">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {lingue.map((l) => <Bottone key={l} primo={l === ling} onClick={() => setLing(l)}>{l.toUpperCase()} · {s.codice[l].length}</Bottone>)}
        {k.data && (
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <a className="font-mono text-[11px] text-accent hover:underline" href={lab.esporta(s.slug, ling, k.data.versione)}>
              ESPORTA {k.data.nome_file} ↓
            </a>
            <CopiaCodice key={`${ling}-${k.data.versione}`} testo={k.data.testo} nome={k.data.nome_file} />
          </div>
        )}
      </div>
      {k.data && (
        <>
          <div className="mb-1 text-[11px] text-fg-muted">
            v{k.data.versione} · legato a {k.data.doc_tipo} v{k.data.doc_versione} · sha {k.data.sha256.slice(0, 12)}
            {k.data.motore && <span> · motore {JSON.stringify(k.data.motore)}</span>}
          </div>
          <pre className={pre}>{k.data.testo}</pre>
        </>
      )}
    </Pannello>
  );
}

// Il desk si apre anche in http da un altro dispositivo, dove navigator.clipboard non c'è: ripiego su execCommand.
// Il testo lo mette l'evento copy, non la textarea (che cambierebbe i fine riga CRLF): la textarea serve solo
// ad avere una selezione.
async function copiaTesto(testo: string) {
  try {
    await navigator.clipboard.writeText(testo);
    return true;
  } catch { /* clipboard assente o negata */ }
  const fuoco = document.activeElement as HTMLElement | null;
  const area = document.createElement("textarea");
  area.value = testo;
  area.readOnly = true;
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  let scritto = false;
  const scrivi = (e: ClipboardEvent) => {
    if (!e.clipboardData) return;
    e.clipboardData.setData("text/plain", testo);
    e.preventDefault();
    scritto = true;
  };
  document.body.appendChild(area);
  document.addEventListener("copy", scrivi);
  try {
    area.select();
    return document.execCommand("copy") && scritto;
  } catch {
    return false;
  } finally {
    document.removeEventListener("copy", scrivi);
    area.remove();
    fuoco?.focus({ preventScroll: true });
  }
}

function CopiaCodice({ testo, nome }: { testo: string; nome: string }) {
  const [esito, setEsito] = useState<{ ok: boolean } | null>(null);
  useEffect(() => {
    if (!esito) return;
    const t = setTimeout(() => setEsito(null), 2000);
    return () => clearTimeout(t);
  }, [esito]);
  return (
    <>
      <Bottone aria-label={`Copia ${nome}`} onClick={async () => setEsito({ ok: await copiaTesto(testo) })}>
        {esito?.ok ? "Copiato" : "Copia"}
      </Bottone>
      <span role="status" className={cn("text-[11px]", esito && !esito.ok ? "text-red-400" : "sr-only")}>
        {esito && (esito.ok ? "Copiato" : "Copia non riuscita: seleziona il testo a mano")}
      </span>
    </>
  );
}

function Reports({ s }: { s: DettaglioStrategia }) {
  const [id, setId] = useState<number | null>(null);
  const r = useQuery({ queryKey: ["lab-report", id], queryFn: () => lab.report(id!), enabled: id !== null });
  if (!s.report?.length) return null;
  return (
    <Pannello titolo="REPORT">
      {!eIdea(s) && !s.storico && <div className="mb-3"><ReplicaMC s={s} /></div>}
      <Tabella testa={["#", "FASE", "FILE", "N", "PF", "WIN", "t", "NETTO", "MAX DD", "FONTE", ""]}>
        {s.report.map((x) => {
          const s1 = x.fase === "s1";
          const n = (v: ReactNode) => (s1 ? <span className="text-fg-dim" title={S1_NASCOSTO}>—</span> : v);
          return (
          <tr key={x.id} onClick={() => setId(x.id === id ? null : x.id)} className={cn("cursor-pointer hover:bg-bg-elevated", x.id === id && "bg-bg-elevated")}>
            <td className="font-mono"><ApriRiga aperta={x.id === id}>{x.id}</ApriRiga></td><td className="font-mono">{x.fase}</td>
            <td className="font-mono">
              {x.nome_file}
              {Object.values(s.numeri ?? {}).some((m) => m?.report_id === x.id) && <span className="text-accent"> · numeri</span>}
              {x.importato && <span className="text-fg-dim"> · storico</span>}
            </td>
            <td className="text-right font-mono">{x.numeri?.n ?? "—"}</td>
            <td className="text-right font-mono">{n(num(x.numeri?.pf, 2))}</td>
            <td className="text-right font-mono">{n(x.numeri?.win == null ? "—" : `${Math.round(x.numeri.win * 100)}%`)}</td>
            <td className="text-right font-mono">{n(num(x.numeri?.t, 2))}</td>
            <td className="text-right font-mono">{n(usd(x.numeri?.netto))}</td>
            <td className="text-right font-mono">{n(usd(x.numeri?.max_dd))}</td>
            <td className="text-fg-muted">{x.fonte === "mc" ? "MultiCharts" : "motore"} · SPEC v{x.spec_versione}</td>
            <td>{!s1 && <a className="text-accent" href={lab.xlsx(x.id)} onClick={(e) => e.stopPropagation()}>.xlsx ↓</a>}</td>
          </tr>
          );
        })}
      </Tabella>
      {r.data?.trade && (
        <div className="mt-3 space-y-2">
          <div className="text-[11px] text-fg-muted">
            {r.data.nome_file} · {r.data.n_trade} trade{r.data.fase !== "s1" && ` · netto $${num(r.data.netto, 0)}`} · esportato {r.data.export_time?.replace("T", " ").slice(0, 16)}
            {r.data.settings["Symbol Name"] && ` · ${r.data.settings["Symbol Name"]}`}{r.data.settings["Compression"] && ` · ${r.data.settings["Compression"]}`}
          </div>
          {r.data.fase === "s1" ? <div className="text-[11px] text-fg-dim">Curva e netto nascosti: lo S1 gira su giorni che sono OOS.</div>
            : <Equity trade={r.data.trade} />}
        </div>
      )}
    </Pannello>
  );
}

// L'OOS interrotto da un riavvio non si rifà da solo (lab/run.recupera_interrotte): si vede in cima alla scheda,
// finché non ne viene chiesto un altro.
function OosInterrotto({ slug }: { slug: string }) {
  const q = useQuery({ queryKey: ["lab-run", slug], queryFn: () => lab.run(slug) });
  const oos = (q.data?.run ?? []).filter((r) => r.tipo === "oos").at(-1);
  if (!oos?.errore?.startsWith("interrotta")) return null;
  const come = oos.errore.split("\n")[0].replace(/^interrotta: /, "");
  return <Avvisi testi={[`Run OOS #${oos.id} interrotta: ${come}.`]} />;
}

const STATO_RUN: Record<string, ToniStato> = { fatta: "ok", errore: "problema", "in corso": "attesa", "in coda": "attesa" };

function Runs({ slug }: { slug: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["lab-run", slug], queryFn: () => lab.run(slug),
    refetchInterval: (x) => (x.state.data?.run.some((r) => r.stato === "in coda" || r.stato === "in corso") ? 3000 : false),
  });
  const [tipo, setTipo] = useState("misura");
  const [par, setPar] = useState("{}");
  const [aperta, setAperta] = useState<number | null>(null);
  const nuova = useMutation({
    mutationFn: (x: { tipo: string; par: string; versione?: number }) => lab.nuovaRun(slug, x.tipo, JSON.parse(x.par || "{}"), x.versione),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["lab-run", slug] }); qc.invalidateQueries({ queryKey: ["lab-strategia", slug] }); },
  });
  const runs = q.data?.run ?? [];
  // solo il rifiuto per meccanica mancante (lab/cancelli.troncamento): non FALLISCE, NON VERIFICABILE o in coda
  const manca = nuova.error ? (nuova.error as Error).message.match(/manca la meccanica intera del codice python v(\d+)/) : null;
  return (
    <Pannello titolo="RUN DEL MOTORE">
      {runs.length > 0 && (
        <Tabella testa={["#", "TIPO", "STATO", "FINESTRA", "TRADE", "RISULTATO", "CHIESTA", "DURATA"]}>
          {runs.map((r) => (
            <tr key={r.id} onClick={() => setAperta(aperta === r.id ? null : r.id)} className="cursor-pointer hover:bg-bg-elevated">
              <td className="font-mono"><ApriRiga aperta={aperta === r.id}>{r.id}</ApriRiga></td><td className="font-mono">{r.tipo}</td>
              <td><Stato tono={STATO_RUN[r.stato] ?? "attesa"}>{r.stato}</Stato></td>
              <td className="whitespace-nowrap font-mono text-fg-muted">{r.dal ? `${r.dal} → ${r.al}` : "—"}</td>
              <td className="font-mono">{num((r.tipo === "ritardo" ? (r.metriche?.normale as { trade?: number } | undefined) : r.metriche)?.trade, 0)}</td>
              <td className="font-mono">{risultato(r)}</td>
              <td className="whitespace-nowrap text-fg-muted">{quando(r.chiesta_il)} · {r.autore}</td>
              <td className="font-mono text-fg-muted">{r.durata_s !== null ? `${num(r.durata_s, 1)} s` : ""}</td>
            </tr>
          ))}
        </Tabella>
      )}
      {aperta !== null && (() => {
        const r = runs.find((x) => x.id === aperta)!;
        return <pre className={cn(pre, "mt-2")}>{JSON.stringify({ parametri_chiesti: r.parametri, impostazione: r.impostazione, motore: r.motore_commit, metriche: r.tipo === "s1" && r.metriche ? { trade: r.metriche.trade, nascosto: S1_NASCOSTO } : r.metriche, report: r.report_ids, errore: r.errore }, null, 2)}</pre>;
      })()}
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <Campo etichetta="tipo">
          <Scelta value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="misura">misura (in-sample del perimetro)</option>
            <option value="meccanica">meccanica (trade, orari, troncamento: serve prima delle altre)</option>
            <option value="s1">s1 (meccanica, ultimi 100 giorni)</option>
            <option value="is">is (2020-2024)</option>
            <option value="oos">oos (passo di pipeline: una volta sola)</option>
            <option value="griglia">griglia (robustezza: gli intervalli della SPEC, solo l'IS)</option>
            <option value="ritardo">ritardo (l'IS con gli ingressi una barra dopo)</option>
          </Scelta>
        </Campo>
        <Campo etichetta="parametri (JSON, come --set; non per s1, griglia e ritardo)">
          <input value={par} onChange={(e) => setPar(e.target.value)} className="w-72 rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none" />
        </Campo>
        <Bottone primo disabled={nuova.isPending} onClick={() => {
          if (tipo === "oos" && !confirm("L'OOS si gira una volta sola. Procedo?")) return;
          nuova.mutate({ tipo, par });
        }}>
          {nuova.isPending ? "…" : "Chiedi la run"}
        </Bottone>
      </div>
      <Avvisi testi={[nuova.isError ? (nuova.error as Error).message : null, q.isError ? (q.error as Error).message : null]} />
      {manca && (
        <Bottone primo className="mt-2" disabled={nuova.isPending}
          onClick={() => nuova.mutate({ tipo: "meccanica", par: nuova.variables!.par, versione: Number(manca[1]) })}>
          lancia la meccanica (codice v{manca[1]}, stessi parametri)
        </Bottone>
      )}
    </Pannello>
  );
}

function risultato(r: Run) {
  const m = r.metriche;
  // un'interruzione si legge intera: dice se è stata rifatta o se va richiesta a mano
  if (r.errore) return <span className="text-red-400">{r.errore.split("\n")[0].slice(0, r.errore.startsWith("interrotta") ? 200 : 80)}</span>;
  if (!m) return "—";
  if (r.tipo === "s1") return <span className="text-fg-dim" title={S1_NASCOSTO}>risultati nascosti</span>;
  if (r.tipo === "meccanica") {
    if (m.giorno) return `solo il giorno ${String(m.giorno)}`;
    const e = (m.troncamento as { esito?: string } | undefined)?.esito;
    return e ? <Stato tono={e === "passa" ? "ok" : e === "fallisce" ? "problema" : "attenzione"}>troncamento: {e}</Stato>
      : <Stato tono="attesa">troncamento non fatto</Stato>;
  }
  if (r.tipo === "ritardo") {                  // lab/ritardo.confronto: l'IS com'è e con gli ingressi una barra dopo
    if (m.esito !== "misurato") return `non verificabile: ${String(m.motivo ?? "")}`;
    const [a, b] = [m.normale as { netto: number }, m.ritardato as { netto: number }];
    return `netto ${usd(a.netto)} → ${usd(b.netto)} · ${m.resta_pct == null ? "netto normale non positivo" : `resta il ${num(m.resta_pct, 0)}%`}`;
  }
  if (r.tipo === "misura") return `t ${num(m.t)} · ${num(m.errori_standard)} err. std · $${num(m.dollari_al_giorno_per_micro)}/g/micro`;
  return `netto $${num(m.netto, 0)}`;
}

const ESITO: Record<string, ToniStato> = { passa: "ok", valido: "ok", "non passa": "problema", invalido: "attenzione", sospeso: "attesa", bug: "attenzione" };
const statoEsito = (e: string | null | undefined) => (e ? <Stato tono={ESITO[e] ?? "attesa"}>{e}</Stato> : "—");

function Giudizi({ s }: { s: DettaglioStrategia }) {
  const q = useQuery({ queryKey: ["lab-giudizi", s.slug], queryFn: () => lab.giudizi(s.slug) });
  const [aperto, setAperto] = useState<number | null>(null);
  const g = q.data?.giudizi ?? [];
  if (!g.length) return null;
  return (
    <Pannello titolo="GIUDIZI E VERDETTI">
      <Tabella testa={["#", "FASE", "SCRIPT", "VERDETTO", "VIA", "MISURE", "QUANDO"]}>
        {g.map((x) => {
          const v = x.verdetti.filter((y) => y.esito !== "sospeso").at(-1) ?? x.verdetti.at(-1);
          return (
            <tr key={x.id} onClick={() => setAperto(aperto === x.id ? null : x.id)} className="cursor-pointer hover:bg-bg-elevated">
              <td className="font-mono"><ApriRiga aperta={aperto === x.id}>{x.id}</ApriRiga></td><td className="font-mono">{x.fase}</td>
              <td>{statoEsito(x.esito_script)}</td>
              <td>{v ? statoEsito(v.esito) : <Stato tono="attenzione">da verbalizzare</Stato>}</td>
              <td className="font-mono">{x.via ?? "—"}</td>
              <td className="font-mono text-fg-muted">{misure(x)}</td>
              <td className="whitespace-nowrap text-fg-muted">{quando(x.creato_il)}</td>
            </tr>
          );
        })}
      </Tabella>
      {aperto !== null && <GiudizioAperto g={g.find((x) => x.id === aperto)!} />}
    </Pannello>
  );
}

function misure(g: Giudizio) {
  const m = g.metriche;
  if (g.fase === "s1") return `n ${num(m.n, 0)}`;
  if (g.fase === "book") return `Δ iid ${num(m.delta_iid_pp, 1)} pp · Δ cont. ${num(m.delta_contiguo_pp, 1)} · peggiore $${num(m.giornata_peggiore, 0)}`;
  if (g.fase === "prop") {
    const b = (m as unknown as { book: Record<string, number> | null; via_a: boolean }).book;
    const a = (m as unknown as { via_a: boolean }).via_a;
    return `via A ${a ? "sì" : "no"}` + (b ? ` · book Δ iid ${num(b.delta_iid_pp, 1)} pp · Δ cont. ${num(b.delta_contiguo_pp, 1)}` : " · nessun book");
  }
  return `n ${num(m.n, 0)} · t ${num(m.t)} · WR ${num(m.wr, 1)}% · DD $${num(m.dd, 0)}`;
}

function GiudizioAperto({ g }: { g: Giudizio }) {
  const qc = useQueryClient();
  const [esito, setEsito] = useState("");
  const [nota, setNota] = useState("");
  const finale = g.verdetti.some((v) => v.esito !== "sospeso");
  const verb = useMutation({
    mutationFn: () => lab.verbale(g.id, esito || null, nota),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["lab-giudizi", g.slug] }); qc.invalidateQueries({ queryKey: ["lab-strategia", g.slug] }); qc.invalidateQueries({ queryKey: ["lab-strategie"] }); },
  });
  return (
    <div className="mt-3 space-y-2">
      <Avvisi tono="attenzione" testi={g.avvisi} />
      {g.verdetti.map((v) => (
        <div key={v.id} className="text-[11px]">{statoEsito(v.esito)} · {v.autore} · {quando(v.creato_il)}{v.nota && (g.fase === "s1" ? " · nota nascosta (può contenere risultati dello S1)" : ` · ${v.nota}`)}</div>
      ))}
      <pre className={pre}>{g.fase === "s1" ? outputS1(g.output) : g.output}</pre>
      <div className="text-[11px] text-fg-dim">
        report {g.report_id}{g.report_x10_id && ` (x10 ${g.report_x10_id})`} · SPEC v{g.spec_versione} · {g.pipeline_tipo} v{g.pipeline_versione}
        {g.prop_eval_versione && ` · prop_eval v${g.prop_eval_versione}`} · giudici {Object.values(g.giudici).map((x) => String(x).slice(0, 8)).join(" ")}
      </div>
      {!finale && (
        <div className="flex flex-wrap items-end gap-2">
          <Campo etichetta="verbale">
            <Scelta value={esito} onChange={(e) => setEsito(e.target.value)}>
              <option value="">l'esito dello script ({g.esito_script})</option>
              <option value="invalido">invalido (report da rigirare)</option>
              <option value="sospeso">sospeso (con una domanda)</option>
              {g.fase === "s1" && <option value="bug">bug</option>}
            </Scelta>
          </Campo>
          <Campo etichetta="nota">
            <input value={nota} onChange={(e) => setNota(e.target.value)} className="w-96 rounded border border-border bg-bg px-2 py-1 text-xs focus:border-accent focus:outline-none" />
          </Campo>
          <Bottone primo disabled={verb.isPending} onClick={() => verb.mutate()}>Scrivi il verbale</Bottone>
        </div>
      )}
      <Avvisi testi={[verb.isError ? (verb.error as Error).message : null]} />
    </div>
  );
}

function Cronologia({ s }: { s: DettaglioStrategia }) {
  const salta = new Set(["seq", "ts", "kind", "catena", "idea", "prev", "hash", "importato"]);
  return (
    <Pannello titolo="CRONOLOGIA (CATENA DEGLI EVENTI)">
      <Tabella testa={["#", "QUANDO", "COSA", "DETTAGLI"]}>
        {[...s.cronologia].reverse().map((e) => (
          <tr key={`${e.catena}-${e.seq}`}>
            <td className="font-mono text-fg-muted">{e.seq}</td>
            <td className="whitespace-nowrap text-fg-muted">{quando(e.ts)}</td>
            <td className="font-mono">{e.kind}</td>
            <td className="font-mono text-[10px] text-fg-muted">
              {Object.entries(e).filter(([k]) => !salta.has(k)).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(" · ").slice(0, 300)}
            </td>
          </tr>
        ))}
      </Tabella>
    </Pannello>
  );
}
