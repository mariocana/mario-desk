// L'elenco delle strategie (dalla SPEC in poi) e, a parte, delle idee (mai arrivate a una SPEC: il lavoro di
// /ricerca, aperte o chiuse). Dal 02/12/2026 nessuno stato di giudizio: la costruzione finisce all'OOS e restano il
// passo, ferma, e i numeri di IS e OOS, ordinabili. Dal 03/12/2026 qui non si dice se una strategia è uccisa: si
// toglie da un book o da un portafoglio nel tab Simulatore. Le idee si filtrano ancora fra aperte e chiuse. Dove gira una versione (book prop, portafoglio
// live) lo dice il tab Simulatore, non questa lista. Le strategie sono raggruppate: una strategia (il codice, la
// radice della famiglia) e sotto le sue versioni.
import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { eIdea, indicePasso, lab, quando, type Numeri, type Strategia } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Scelta, Tabella, ApriRiga } from "../gex/ui";

type Gruppo = "strategie" | "idee";
type Vita = "vive" | "uccise";
const NOME_VITA: Record<Vita, string> = { vive: "APERTE", uccise: "CHIUSE" };
// fin dove è arrivata la costruzione
const PASSO_MIN: Record<string, [string, number]> = {
  "": ["ogni passo", -1], oos: ["OOS fatto", indicePasso("oos")], is: ["almeno l'IS", indicePasso("is")],
  s1: ["almeno lo s1", indicePasso("s1")],
};
// la costruzione: s1 la meccanica, IS e OOS validi
const COSTRUZIONE = ["s1", "is", "oos"];

export function Verdetti({ s }: { s: Pick<Strategia, "verdetti" | "ferma"> }) {
  const badge = (nome: string, e: string | null | undefined, titolo: string, ferma = false) => (
    <span key={nome} title={titolo}
      className={cn("rounded px-1", !e ? "text-fg-dim" : e === "passa" || e === "valido" ? "bg-green-950 text-green-300" : "bg-red-950 text-red-300",
        ferma && "ring-1 ring-amber-500")}>
      {nome}{e ? (e === "passa" || e === "valido" ? " ✓" : " ✗") : ""}
    </span>
  );
  return (
    <span className="flex items-center gap-1 font-mono text-[11px]">
      {COSTRUZIONE.map((f) => badge(f.toUpperCase(), s.verdetti[f], s.verdetti[f] ? `${f}: ${s.verdetti[f]}` : `${f}: nessun verdetto`, s.ferma.includes(f)))}
    </span>
  );
}

// le colonne ordinabili: [fase, campo]
type Col = { fase: "is" | "oos"; campo: "n" | "trade_al_giorno" | "pf" | "win" | "t" };
const COLONNE: [string, Col][] = [
  ["IS: N", { fase: "is", campo: "n" }], ["TR/G", { fase: "is", campo: "trade_al_giorno" }], ["PF", { fase: "is", campo: "pf" }],
  ["WIN", { fase: "is", campo: "win" }], ["t", { fase: "is", campo: "t" }], ["OOS: N", { fase: "oos", campo: "n" }],
  ["PF", { fase: "oos", campo: "pf" }], ["WIN", { fase: "oos", campo: "win" }], ["t", { fase: "oos", campo: "t" }],
];
const valore = (s: Strategia, c: Col) => {
  const m = s.numeri?.[c.fase];       // mai lo S1 al posto dell'IS: gira su giorni che sono OOS
  const x = m?.n ? m[c.campo] : undefined;
  return typeof x === "number" ? x : null;
};

const f2 = (x: number | null | undefined, d = 2) => (x == null ? "—" : x.toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pc = (x: number | undefined) => (x == null ? "—" : `${Math.round(x * 100)}%`);
// sopra o sotto la soglia: col colore e con ▲/▼, così si legge anche senza i colori
function Soglia({ x, soglia }: { x: number | null | undefined; soglia: number }) {
  if (x == null) return <span className="text-fg-dim">—</span>;
  const sopra = x >= soglia;
  return (
    <span className={sopra ? "text-green-400" : "text-red-400"} title={`${sopra ? "sopra" : "sotto"} la soglia ${soglia}`}>
      <span aria-hidden className="mr-0.5 text-[9px]">{sopra ? "▲" : "▼"}</span>{f2(x)}
    </span>
  );
}

// le colonne del Lab Terminal: N, trade al giorno, PF, e il win rate e il t che usa la pipeline
// bordo: la linea che separa l'OOS dall'IS
function CelleNumeri({ m, trG = true, bordo = false }: { m?: Numeri; trG?: boolean; bordo?: boolean }) {
  const primo = cn(bordo && "border-l border-l-border-strong");
  if (!m?.n) return <><td className={cn("text-fg-dim", primo)}>—</td>{trG && <td />}<td /><td /><td /></>;
  return (
    <>
      <td className={cn("text-right font-mono", primo)}>{m.n.toLocaleString("it-IT")}</td>
      {trG && <td className="text-right font-mono text-fg-muted">{f2(m.trade_al_giorno)}</td>}
      <td className="text-right font-mono"><Soglia x={m.pf} soglia={1} /></td>
      <td className="text-right font-mono">{pc(m.win)}</td>
      <td className="text-right font-mono"><Soglia x={m.t} soglia={2} /></td>
    </>
  );
}

// L'export nel repo git (lab/esporta.py): SPEC, codice, checklist e stato delle strategie del Lab, senza numeri.
// In locale scrive nella cartella montata (multicharts/lab); altrimenti lo zip
function Esporta() {
  const dove = useQuery({ queryKey: ["lab-export"], queryFn: lab.exportDove, retry: false });
  const m = useMutation({ mutationFn: lab.esportaRepo });
  if (dove.isError) return null;
  const r = m.data;
  return (
    <span className="ml-auto flex items-center gap-2 text-[11px]">
      {r && <span className="text-fg-muted">
        {r.nuovi.length + r.cambiati.length ? `${r.nuovi.length} nuovi, ${r.cambiati.length} cambiati` : "niente di nuovo"}
        {r.estranei.length ? ` · ${r.estranei.length} file non del Lab lasciati com'erano` : ""} · ora il commit in multicharts
      </span>}
      {m.isError && <span className="text-red-400">{(m.error as Error).message}</span>}
      {dove.data?.montata && (
        <button onClick={() => m.mutate()} disabled={m.isPending}
          className="rounded border border-border px-2 py-1 font-mono text-fg-muted hover:border-accent hover:text-fg">
          ESPORTA NEL REPO
        </button>
      )}
      <a href={lab.exportZip} className="rounded border border-border px-2 py-1 font-mono text-fg-muted hover:border-accent hover:text-fg">
        ZIP ↓
      </a>
    </span>
  );
}

export function Strategie({ apri }: { apri: (slug: string) => void }) {
  const q = useQuery({ queryKey: ["lab-strategie"], queryFn: lab.strategie, refetchInterval: 30_000 });
  const [gruppo, setGruppo] = useState<Gruppo>("strategie");
  const [vita, setVita] = useState<Set<Vita>>(new Set(["vive", "uccise"]));
  const [passoMin, setPassoMin] = useState("");
  const [catena, setCatena] = useState("lavoro");
  const [cerca, setCerca] = useState("");
  const [asset, setAsset] = useState("");
  const [ordina, setOrdina] = useState<{ i: number; giu: boolean } | null>(null);
  const tutte = q.data?.strategie ?? [];
  // "lavoro" = il registro e lo storico di lab.py (fase 8); la catena prova resta a parte
  const nella = (c: string) => !catena || (catena === "lavoro" ? c !== "prova" : c === catena);
  const nelGruppo = (s: Strategia, g: Gruppo) => (g === "idee") === eIdea(s) && nella(s.catena);
  const vitaDi = (s: Strategia): Vita => (s.uccisa ? "uccise" : "vive");
  const perGruppo = useMemo(() => ({ strategie: tutte.filter((x) => nelGruppo(x, "strategie")).length,
                                     idee: tutte.filter((x) => nelGruppo(x, "idee")).length }), [tutte, catena]);
  const conta = useMemo(() => ({ vive: tutte.filter((x) => nelGruppo(x, "idee") && !x.uccisa).length,
                                 uccise: tutte.filter((x) => nelGruppo(x, "idee") && !!x.uccisa).length }), [tutte, catena]);
  const scegli = (g: Gruppo) => { setGruppo(g); setVita(new Set(["vive", "uccise"])); setOrdina(null); setAsset(""); };
  // gli asset (il mercato) davvero presenti nel gruppo e nella catena scelti
  const assets = useMemo(() => [...new Set(tutte.filter((x) => nelGruppo(x, gruppo) && x.mercato).map((x) => x.mercato as string))].sort(),
    [tutte, gruppo, catena]);
  const assetAttivo = assets.includes(asset) ? asset : "";
  const viste = tutte
    .filter((s) => nelGruppo(s, gruppo) && (gruppo === "strategie" || vita.has(vitaDi(s))))
    .filter((s) => !assetAttivo || s.mercato === assetAttivo)
    .filter((s) => gruppo === "idee" || indicePasso(s.passo) >= PASSO_MIN[passoMin][1])
    .filter((s) => !cerca || `${s.slug} ${s.titolo} ${s.versione?.strategia_titolo ?? ""} ${s.versione?.nome ?? ""}`.toLowerCase().includes(cerca.toLowerCase()))
    .sort((a, b) => b.nata_il.localeCompare(a.nata_il));
  // ordinate per una colonna dei numeri: una lista sola, senza gruppi; chi non ha il numero va in fondo
  const ordinate = ordina && [...viste].sort((a, b) => {
    const [x, y] = [valore(a, COLONNE[ordina.i][1]), valore(b, COLONNE[ordina.i][1])];
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    return ordina.giu ? y - x : x - y;
  });
  // strategie e versioni: le versioni visibili raggruppate per strategia (la radice della famiglia), la strategia
  // con la versione più recente prima; dentro, le versioni in ordine di nascita
  const famiglie = useMemo(() => {
    const m = new Map<string, Strategia[]>();
    for (const s of viste) {
      const k = s.versione?.strategia ?? s.slug;
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()].map(([k, vv]) => ({ k, vv: [...vv].sort((a, b) => a.nata_il.localeCompare(b.nata_il)) }));
  }, [viste]);
  const versioniDi = useMemo(() => {
    const m: Record<string, number> = {};
    for (const s of tutte) if (nelGruppo(s, "strategie")) { const k = s.versione?.strategia ?? s.slug; m[k] = (m[k] ?? 0) + 1; }
    return m;
  }, [tutte, catena]);
  // un clic: dal più alto; due: dal più basso; tre: di nuovo per strategia
  const clicColonna = (i: number) => setOrdina((o) => (!o || o.i !== i ? { i, giu: true } : o.giu ? { i, giu: false } : null));
  const testaNumeri: ReactNode[] = COLONNE.map(([nome], i) => (
    <button key={i} onClick={() => clicColonna(i)} title="ordina: un clic dal più alto, due dal più basso, tre come prima"
      className={cn("font-mono hover:text-fg", ordina?.i === i && "text-accent")}>
      {nome}{ordina?.i === i ? (ordina.giu ? " ↓" : " ↑") : ""}
    </button>
  ));
  type Riga = { s: Strategia; testa: string | null; figlia: boolean };
  const righe: Riga[] = gruppo === "idee" ? viste.map((s) => ({ s, testa: null, figlia: false }))
    : ordinate ? ordinate.map((s) => ({ s, testa: null, figlia: false }))
    : famiglie.flatMap((f) => {
      const tot = versioniDi[f.k] ?? f.vv.length;
      const titolo = f.vv[0].versione?.strategia_titolo ?? f.vv[0].titolo;
      return tot > 1
        ? [{ s: f.vv[0], testa: `${titolo} · ${tot} versioni${f.vv.length < tot ? ` (${f.vv.length} con questi filtri)` : ""}`, figlia: false },
           ...f.vv.map((s) => ({ s, testa: null, figlia: true }))]
        : f.vv.map((s) => ({ s, testa: null, figlia: false }));
    });

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-1">
        {(["strategie", "idee"] as const).map((g) => (
          <button key={g} onClick={() => scegli(g)}
            className={cn("rounded border px-3 py-1 font-mono text-xs uppercase",
              gruppo === g ? "border-accent bg-bg-elevated text-fg" : "border-border text-fg-muted hover:text-fg")}>
            {g} <span className="text-fg-dim">{perGruppo[g]}</span>
          </button>
        ))}
        <span className="ml-2 text-[11px] text-fg-dim">
          {gruppo === "strategie" ? "dalla SPEC in poi: la costruzione finisce all'OOS; dove gira lo dice il Simulatore"
            : "mai arrivate a una SPEC: il lavoro di /ricerca, aperte e chiuse"}
        </span>
        <Esporta />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {gruppo === "idee" && (["vive", "uccise"] as const).map((v) => (
          <button key={v} onClick={() => setVita((x) => { const n = new Set(x); n.has(v) ? n.delete(v) : n.add(v); return n; })}
            className={cn("rounded border px-2 py-0.5 font-mono text-[11px]",
              vita.has(v) ? "border-border-strong bg-bg-elevated" : "border-border text-fg-dim")}>
            <span className={vita.has(v) ? (v === "uccise" ? "text-red-400" : "text-fg") : ""}>{NOME_VITA[v]}</span>{" "}
            <span className="text-fg-dim">{conta[v]}</span>
          </button>
        ))}
        {gruppo === "strategie" && (
          <Scelta value={passoMin} onChange={(e) => setPassoMin(e.target.value)}>
            {Object.entries(PASSO_MIN).map(([k, [nome]]) => <option key={k} value={k}>{nome}</option>)}
          </Scelta>
        )}
        <Scelta value={catena} onChange={(e) => setCatena(e.target.value)}>
          <option value="lavoro">registro + storico</option>
          <option value="registro">registro (nate nel Lab)</option>
          <option value="storico">storico (lab.py)</option>
          <option value="prova">prova (a secco)</option>
          <option value="">tutte le catene</option>
        </Scelta>
        <Scelta value={assetAttivo} onChange={(e) => setAsset(e.target.value)} aria-label="filtra per asset">
          <option value="">tutti gli asset</option>
          {assets.map((a) => <option key={a} value={a}>{a}</option>)}
        </Scelta>
        {ordina && <button onClick={() => setOrdina(null)} className="text-[11px] text-accent hover:underline">raggruppa per strategia</button>}
        <input value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="cerca"
          className="ml-auto rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none" />
      </div>
      <Avvisi testi={[q.isError ? (q.error as Error).message : null]} />
      <div className="rounded border border-border bg-bg-panel p-2">
        <Tabella testa={gruppo === "idee"
          ? ["IDEA", "PASSO", "PORTA", "MERCATO", "CATENA", "NATA"]
          : ["STRATEGIA · VERSIONE", "PASSO", "INSTR", ...testaNumeri, "COSTRUZIONE", "CATENA"]}>
          {righe.map(({ s, testa, figlia }) => testa ? (
            <tr key={`f-${s.versione?.strategia ?? s.slug}`} className="border-t border-border-strong">
              <td colSpan={14} className="pt-2 font-mono text-[11px] uppercase tracking-wide text-fg-muted">{testa}</td>
            </tr>
          ) : (
            <tr key={s.slug} onClick={() => apri(s.slug)} className="cursor-pointer hover:bg-bg-elevated">
              <td className={cn(figlia && "pl-5")}>
                {gruppo === "idee" ? <>
                  <ApriRiga className="font-mono text-fg">{s.slug}</ApriRiga>
                  <div className="text-[11px] text-fg-muted">{s.titolo}{s.madre && <span className="text-fg-dim"> · variante di {s.madre}</span>}</div>
                </> : <>
                  <ApriRiga className="font-mono text-fg">
                    {figlia ? <><span className="text-fg-dim">└ </span>versione {s.versione?.nome}</>
                      : <>{s.versione?.strategia_titolo ?? s.titolo}{ordinate && versioniDi[s.versione?.strategia ?? s.slug] > 1 && <span className="text-accent"> · {s.versione?.nome}</span>}</>}
                  </ApriRiga>
                  <div className="text-[11px] text-fg-muted">
                    {s.slug}{s.versione?.grafico.timeframe && <span className="text-fg-dim"> · {s.versione.grafico.timeframe}{s.versione.grafico.sessione ? ` ${s.versione.grafico.sessione}` : ""}</span>}
                  </div>
                </>}
              </td>
              <td className="whitespace-nowrap">
                {gruppo === "idee" && s.uccisa
                  ? <span className="text-red-400" title={`chiusa il ${quando(s.uccisa.ts)}`}>chiusa · {s.uccisa.passo}</span>
                  : <span className="text-fg-muted">{s.passo}</span>}
                {s.ferma.length > 0 && <span className="text-amber-400"> · ferma</span>}
              </td>
              {gruppo === "idee" ? (
                <>
                  <td className="text-fg-muted">{s.porta === "researcher" ? "ricercatore" : s.porta === "user" ? "Mario" : "—"}</td>
                  <td className="font-mono">{s.mercato ?? "—"}</td>
                  <td className="text-fg-muted">{s.catena}</td>
                  <td className="whitespace-nowrap text-fg-muted">{quando(s.nata_il)}</td>
                </>
              ) : (
                <>
                  <td className="font-mono">{s.mercato ?? "—"}</td>
                  <CelleNumeri m={s.numeri?.is} />
                  <CelleNumeri m={s.numeri?.oos} trG={false} bordo />
                  <td><Verdetti s={s} /></td>
                  <td className={s.catena === "storico" ? "text-amber-300/80" : "text-fg-muted"}>{s.catena === "storico" ? "storico lab.py" : s.catena}</td>
                </>
              )}
            </tr>
          ))}
        </Tabella>
        {q.isSuccess && viste.length === 0 && <p className="p-3 text-xs text-fg-dim">{gruppo === "idee" ? "Nessuna idea" : "Nessuna strategia"} con questi filtri.</p>}
      </div>
    </section>
  );
}
