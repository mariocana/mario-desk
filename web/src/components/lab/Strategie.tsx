// L'elenco delle strategie (dalla SPEC in poi) e, a parte, delle idee (mai arrivate a una SPEC: il lavoro di
// /ricerca, aperte o chiuse), con lo stato calcolato dagli eventi del Lab.
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { COLORE_STATO, eIdea, lab, quando, type Numeri, type Strategia } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Scelta, Tabella } from "../gex/ui";

const STATI = ["IDEA", "TESTING", "VALIDATED", "LIVE", "DEBUNKED"] as const;
type Gruppo = "strategie" | "idee";
// gli stati che hanno senso in ciascun gruppo, e quelli accesi all'inizio
const STATI_DI: Record<Gruppo, readonly string[]> = { strategie: ["TESTING", "VALIDATED", "LIVE", "DEBUNKED"], idee: ["IDEA", "DEBUNKED"] };
const ACCESI: Record<Gruppo, string[]> = { strategie: ["TESTING", "VALIDATED", "LIVE"], idee: ["IDEA", "DEBUNKED"] };
// la costruzione (s1 la meccanica, is e oos validi) e le verifiche (prop, live). Per lo storico la verifica prop
// è il book di lab.py
const COSTRUZIONE = ["s1", "is", "oos"];

export function Verdetti({ s }: { s: Pick<Strategia, "verdetti" | "ferma" | "verifiche"> }) {
  const badge = (nome: string, e: string | null | undefined, titolo: string, ferma = false) => (
    <span key={nome} title={titolo}
      className={cn("rounded px-1", !e ? "text-fg-dim" : e === "passa" || e === "valido" ? "bg-green-950 text-green-300" : "bg-red-950 text-red-300",
        ferma && "ring-1 ring-amber-500")}>
      {nome}
    </span>
  );
  const prop = s.verifiche?.prop ?? s.verdetti.prop ?? s.verdetti.book;
  return (
    <span className="flex items-center gap-1 font-mono text-[10px]">
      {COSTRUZIONE.map((f) => badge(f.toUpperCase(), s.verdetti[f], s.verdetti[f] ? `${f}: ${s.verdetti[f]}` : `${f}: nessun verdetto`, s.ferma.includes(f)))}
      <span className="text-fg-dim">│</span>
      {badge("PROP", prop, prop ? `verifica prop: ${prop}${s.verifiche?.prop_via ? ` (${s.verifiche.prop_via === "book" ? "con il book" : "da sola, via A"})` : ""}` : "verifica prop: da fare")}
      {badge("LIVE", s.verifiche?.live, "verifica live: non ancora attiva")}
    </span>
  );
}

const f2 = (x: number | null | undefined, d = 2) => (x == null ? "—" : x.toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pc = (x: number | undefined) => (x == null ? "—" : `${Math.round(x * 100)}%`);
const tono = (x: number | null | undefined, soglia: number) => (x == null ? "text-fg-dim" : x >= soglia ? "text-green-400" : "text-red-400");

// le colonne del Lab Terminal: N, trade al giorno, PF, e il win rate e il t che usa la pipeline
function CelleNumeri({ m, trG = true }: { m?: Numeri; trG?: boolean }) {
  if (!m?.n) return <><td className="text-fg-dim">—</td>{trG && <td />}<td /><td /><td /></>;
  return (
    <>
      <td className="text-right font-mono">{m.n.toLocaleString("it-IT")}</td>
      {trG && <td className="text-right font-mono text-fg-muted">{f2(m.trade_al_giorno)}</td>}
      <td className={cn("text-right font-mono", tono(m.pf, 1))}>{f2(m.pf)}</td>
      <td className="text-right font-mono">{pc(m.win)}</td>
      <td className={cn("text-right font-mono", tono(m.t, 2))}>{f2(m.t)}</td>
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
  const [stati, setStati] = useState<Set<string>>(new Set(ACCESI.strategie));
  const [catena, setCatena] = useState("lavoro");
  const [cerca, setCerca] = useState("");
  const tutte = q.data?.strategie ?? [];
  // "lavoro" = il registro e lo storico di lab.py (fase 8); la catena prova resta a parte
  const nella = (c: string) => !catena || (catena === "lavoro" ? c !== "prova" : c === catena);
  const nelGruppo = (s: Strategia, g: Gruppo) => (g === "idee") === eIdea(s) && nella(s.catena);
  const perGruppo = useMemo(() => ({ strategie: tutte.filter((x) => nelGruppo(x, "strategie")).length,
                                     idee: tutte.filter((x) => nelGruppo(x, "idee")).length }), [tutte, catena]);
  const conta = useMemo(() => Object.fromEntries(STATI.map((s) => [s, tutte.filter((x) => x.stato === s && nelGruppo(x, gruppo)).length])), [tutte, catena, gruppo]);
  const scegli = (g: Gruppo) => { setGruppo(g); setStati(new Set(ACCESI[g])); };
  const viste = tutte
    .filter((s) => stati.has(s.stato) && nelGruppo(s, gruppo))
    .filter((s) => !cerca || `${s.slug} ${s.titolo}`.toLowerCase().includes(cerca.toLowerCase()))
    .sort((a, b) => b.nata_il.localeCompare(a.nata_il));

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
          {gruppo === "strategie" ? "dalla SPEC in poi" : "mai arrivate a una SPEC: il lavoro di /ricerca, aperte e chiuse"}
        </span>
        <Esporta />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {STATI_DI[gruppo].map((s) => (
          <button key={s} onClick={() => setStati((x) => { const n = new Set(x); n.has(s) ? n.delete(s) : n.add(s); return n; })}
            className={cn("rounded border px-2 py-0.5 font-mono text-[11px]",
              stati.has(s) ? "border-border-strong bg-bg-elevated" : "border-border text-fg-dim")}>
            <span className={stati.has(s) ? COLORE_STATO[s] : ""}>{s}</span> <span className="text-fg-dim">{conta[s] ?? 0}</span>
          </button>
        ))}
        <Scelta value={catena} onChange={(e) => setCatena(e.target.value)}>
          <option value="lavoro">registro + storico</option>
          <option value="registro">registro (nate nel Lab)</option>
          <option value="storico">storico (lab.py)</option>
          <option value="prova">prova (a secco)</option>
          <option value="">tutte le catene</option>
        </Scelta>
        <input value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="cerca"
          className="ml-auto rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none" />
      </div>
      <Avvisi testi={[q.isError ? (q.error as Error).message : null]} />
      <div className="rounded border border-border bg-bg-panel p-2">
        <Tabella testa={gruppo === "idee"
          ? ["IDEA", "STATO", "PASSO", "PORTA", "MERCATO", "DESTINAZIONE", "CATENA", "NATA"]
          : ["STRATEGIA", "STATO", "PASSO", "INSTR", "IS: N", "TR/G", "PF", "WIN", "t", "OOS: N", "PF", "WIN", "t", "COSTRUZIONE │ VERIFICHE", "CATENA"]}>
          {viste.map((s) => (
            <tr key={s.slug} onClick={() => apri(s.slug)} className="cursor-pointer hover:bg-bg-elevated">
              <td>
                <div className="font-mono text-fg">{s.slug}</div>
                <div className="text-[11px] text-fg-muted">{s.titolo}{s.madre && <span className="text-fg-dim"> · variante di {s.madre}</span>}</div>
              </td>
              <td className={cn("font-mono", COLORE_STATO[s.stato])}>
                {s.stato}{s.ferma.length > 0 && <span className="text-amber-400"> · ferma</span>}
              </td>
              <td className="text-fg-muted">{s.cimitero ? `cimitero (${s.cimitero})` : s.uccisa ? `uccisa (${s.uccisa.passo})` : s.passo}</td>
              {gruppo === "idee" ? (
                <>
                  <td className="text-fg-muted">{s.porta === "researcher" ? "ricercatore" : s.porta === "user" ? "Mario" : "—"}</td>
                  <td className="font-mono">{s.mercato ?? "—"}</td>
                  <td>{s.destinazione ?? "—"}</td>
                  <td className="text-fg-muted">{s.catena}</td>
                  <td className="whitespace-nowrap text-fg-muted">{quando(s.nata_il)}</td>
                </>
              ) : (
                <>
                  <td className="font-mono">{s.mercato ?? "—"}</td>
                  <CelleNumeri m={s.numeri?.is ?? s.numeri?.s1} />
                  <CelleNumeri m={s.numeri?.oos} trG={false} />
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
