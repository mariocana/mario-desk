// I conti (lab/conti.py, 02/12/2026), nella scheda Conti (prima nel tab Simulatore del Lab): i totali (pass rate, soldi guadagnati), l'elenco, il
// dettaglio con le versioni e i file, e i moduli per aprire un conto e scriverne una versione nuova. Prendono il
// posto di multicharts/live/conti.csv. Il collegamento a MultiCharts sul VPS (saldo dal vivo, avvisi) arriverà dopo.
import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ESITI_CONTO, lab, quando, type AvvisoSentinella, type Conto, type CorpoConto, type DalSaldo, type DalVivo } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { EquityConto } from "./EquityConto";
import { Avvisi, Bottone, Dati, Nota, Pannello, Tabella, Stato, type ToniStato, ApriRiga, Viste } from "../gex/ui";

const usd = (x: number | null | undefined) =>
  x == null ? "—" : `${x < 0 ? "−" : ""}$${Math.abs(x).toLocaleString("it-IT", { maximumFractionDigits: 2 })}`;
const TONO: Record<string, ToniStato> = {
  aperto: "attesa", pass: "ok", funded: "ok", "funded chiuso": "ok", fail: "problema", "fail da confermare": "attenzione",
};
const statoConto = (e: string) => <Stato tono={TONO[e] ?? "attesa"} className="font-mono">{e}</Stato>;
const input = "rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none";
const oggi = () => new Date().toISOString().slice(0, 10);
const minuti = (iso: string) => Math.round((Date.now() - new Date(iso).getTime()) / 60000);
const fa = (iso: string) => { const m = minuti(iso); return m < 1 ? "adesso" : m < 120 ? `${m} min fa` : `${Math.round(m / 60)} ore fa`; };

// I numeri del riquadro di un conto. Prop: quelli scritti a mano nel conto (report, dashboard), come sempre.
// Live: quelli scritti a mano se ci sono; se mancano, quelli che la sentinella ha già (dal_saldo, lab/trade_reali.py),
// detti per quello che sono: il saldo del conto, non un report. Mai un $0 per una voce che non si sa: «—».
type Numeri = {
  pnl: number | null; pnlEtichetta: string; pnlTitolo: string; aperto: number | null;
  trade: number | null; vinti: number | null; tradeDaSaldo: boolean; costi: number | null; costiNota: string | null;
};
function numeri(k: CorpoConto, dest: string, s?: DalSaldo | null): Numeri {
  const costi = k.costo_usd + k.attivazione_usd;
  if (dest !== "live") {
    return { pnl: k.pnl_netto_usd, pnlEtichetta: "P&L netto", pnlTitolo: "scritto a mano nel conto", aperto: null,
             trade: k.trade, vinti: k.vinti, tradeDaSaldo: false, costi, costiNota: null };
  }
  const v = s?.foto ? s : null;
  const mano = k.pnl_netto_usd != null;
  const dal = v?.dal ? v.dal.slice(8, 10) + "/" + v.dal.slice(5, 7) : "";
  return {
    pnl: mano ? k.pnl_netto_usd : v?.realizzato_usd ?? null,
    pnlEtichetta: mano ? "P&L netto (a mano)" : v ? `P&L dal saldo del conto, dal ${dal}` : "P&L netto",
    pnlTitolo: mano ? "scritto a mano nel conto"
      : "saldo chiuso di adesso (equity meno P&L aperto) meno quello della prima foto della sentinella; le posizioni aperte non ci sono. "
        + "Include le commissioni solo se il broker le scala dal saldo; depositi e prelievi non si distinguono",
    aperto: mano ? null : v?.aperto_usd ?? null,
    trade: k.trade ?? v?.trade ?? null, vinti: k.trade != null ? k.vinti : v?.vinti ?? null, tradeDaSaldo: k.trade == null && v != null,
    costi: costi > 0 ? costi : null, costiNota: costi > 0 ? null : "commissioni non nei fill",
  };
}

// il dato dal vivo della sentinella: equity e distanza dal MLL (colorata sulla quota rimasta), vecchio se > 5 min
function Vivo({ v, mll }: { v: DalVivo | null | undefined; mll?: number | null }) {
  if (!v) return <span className="text-fg-dim">—</span>;
  const q = v.distanza != null && mll ? v.distanza / mll : null;
  const col = q == null ? "text-fg-muted" : q <= 0 ? "text-red-400" : q < 0.25 ? "text-orange-400" : q < 0.5 ? "text-amber-300" : "text-green-400";
  return (
    <span className={cn("font-mono", minuti(v.ts) > 5 && "opacity-50")} title={`foto ${quando(v.ts)}${v.limite != null ? ` · limite ${usd(v.limite)} · picco ${usd(v.picco)}` : ""}`}>
      {usd(v.equity)}{v.distanza != null && <span className={col}> · MLL a {usd(v.distanza)}</span>}
      <span className="text-[10px] text-fg-dim"> · {fa(v.ts)}{v.avvisi_24h ? ` · ${v.avvisi_24h} avvisi` : ""}</span>
    </span>
  );
}

// La sentinella in una riga: il battito, e gli avvisi senza un conto (quelli di un conto stanno nel suo dettaglio)
export function StatoSentinella() {
  const s = useQuery({ queryKey: ["lab-sentinella"], queryFn: lab.sentinella, refetchInterval: 30_000 });
  const x = s.data;
  if (!x) return null;
  const b = x.battito;
  const [tono, testo]: [ToniStato, string] = !x.configurata ? ["fuori", "non collegata a questo Lab"]
    : !b ? ["attesa", "nessun battito: sul VPS non è ancora partita"]
    : [minuti(b.ts) > 5 ? "problema" : "ok", `battito ${fa(b.ts)} · mercato ${b.mercato_aperto ? "aperto" : "chiuso"}`];
  const sciolti = x.avvisi.filter((a) => !a.conto);
  return (
    <div className="text-xs">
      <Stato tono={tono}><span className="text-fg-muted">Sentinella:</span> {testo}</Stato>
      {sciolti.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer text-fg-dim hover:text-fg">{sciolti.length} avvisi senza conto</summary>
          <ListaAvvisi avvisi={sciolti.slice(0, 10)} />
        </details>
      )}
    </div>
  );
}

const TONO_LIVELLO: Record<string, ToniStato> = { info: "attesa", attenzione: "attenzione", pericolo: "problema", sfondato: "problema" };
function ListaAvvisi({ avvisi }: { avvisi: AvvisoSentinella[] }) {
  return (
    <Tabella testa={["QUANDO", "LIVELLO", "AVVISO"]}>
      {avvisi.map((a, i) => (
        <tr key={i}>
          <td className="whitespace-nowrap font-mono text-fg-muted">{quando(a.ts)}</td>
          <td><Stato tono={TONO_LIVELLO[a.livello] ?? "attesa"}>{a.livello}</Stato></td>
          <td>{a.testo}</td>
        </tr>
      ))}
    </Tabella>
  );
}

const strategieTesto = (s: { slug: string; micro: number }[]) => s.map((x) => `${x.slug} ${x.micro}`).join(", ");
const daTesto = (t: string) => t.split(",").map((x) => x.trim()).filter(Boolean).map((x) => {
  const [slug, micro] = x.split(/\s+/);
  return { slug, micro: Number((micro ?? "1").replace(",", ".")) };
});

// in corso: quelli che girano ancora (aperto, funded) e i fail da confermare, che chiedono una decisione
const IN_CORSO = new Set(["aperto", "funded", "fail da confermare"]);
type RigaConto = Awaited<ReturnType<typeof lab.conti>>["conti"][number];

export function Conti({ dest }: { dest: "prop" | "live" }) {
  const q = useQuery({ queryKey: ["lab-conti", dest], queryFn: () => lab.conti(dest), refetchInterval: 60_000 });
  const [aperto, setAperto] = useState<string | null>(null);
  const [nuovo, setNuovo] = useState(false);
  const t = q.data?.totali;
  const conti = q.data?.conti ?? [];
  const inCorso = conti.filter((x) => IN_CORSO.has(x.versione.corpo.esito));
  const chiusi = conti.filter((x) => !IN_CORSO.has(x.versione.corpo.esito));
  const nome = (x: RigaConto) => {
    const c = x.versione.corpo;
    return (
      <>
        <ApriRiga aperta={false}>{x.id}</ApriRiga>
        <div className="text-[11px] text-fg-muted">{c.prop ?? c.broker ?? "—"}{c.prova && <span className="ml-1.5 text-amber-300">conto di prova</span>}</div>
      </>
    );
  };
  return (
    <section className="space-y-4">
      {!aperto && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-fg-muted">{t ? `${t.aperti} aperti · ${t.conti} in tutto` : ""}</span>
          <Bottone className="ml-auto" onClick={() => setNuovo(!nuovo)}>{nuovo ? "Annulla" : "Apri un conto"}</Bottone>
        </div>
      )}
      <Avvisi testi={[q.isError ? (q.error as Error).message : null]} />
      {aperto ? (
        <Dettaglio id={aperto} chiudi={() => setAperto(null)} />
      ) : (
        <>
          {nuovo && <NuovoConto dest={dest} fatto={(id) => { setNuovo(false); setAperto(id); }} />}
          {t && t.conti > 0 && (
            <Dati voci={[
              [`${t.aperti} aperti`, `su ${t.conti} conti`],
              ...(dest === "prop" ? [[t.pass_rate == null ? "—" : `${t.pass_rate}%`, `pass rate · ${t.passati} su ${t.decisi} decisi`] as [string, string]] : []),
              ...(dest === "prop" ? [[<span className={t.guadagno_usd < 0 ? "text-red-400" : "text-green-400"}>{usd(t.guadagno_usd)}</span>,
               `guadagnati: ${usd(t.payout_usd)} di payout − ${usd(t.costo_usd + t.attivazione_usd)} di costi`] as [ReactNode, string]] : []),
              [usd(t.pnl_netto_usd), dest === "prop" ? "P&L dei conti (non sono soldi)" : "P&L dei conti (a mano, o dal saldo)"],
              ...(dest === "live" && t.costo_usd + t.attivazione_usd > 0 ? [[usd(t.costo_usd + t.attivazione_usd), "costi"] as [ReactNode, string]] : []),
            ]} />
          )}
          {q.isSuccess && conti.length === 0 && <Nota>Nessun conto {dest} ancora: si apre con «Apri un conto».</Nota>}
          {inCorso.length > 0 && (
            <Pannello titolo={`IN CORSO · ${inCorso.length}`}>
              <Tabella testa={["CONTO", "STATO", "VERSIONI", "DAL", "DAL VIVO", "TRADE", dest === "live" ? "P&L" : "P&L NETTO"]}>
                {inCorso.map((x) => {
                  const c = x.versione.corpo;
                  const n = numeri(c, x.destinazione, x.dal_saldo);
                  return (
                    <tr key={x.id} onClick={() => setAperto(x.id)} className="cursor-pointer hover:bg-bg-elevated">
                      <td>{nome(x)}</td>
                      <td>{statoConto(c.esito)}</td>
                      <td className="text-[11px] text-fg-muted">{strategieTesto(c.strategie)}</td>
                      <td className="whitespace-nowrap font-mono text-fg-muted">{c.inizio ?? "—"}</td>
                      <td><Vivo v={x.dal_vivo} mll={x.dal_vivo?.mll} /></td>
                      <td className="text-right font-mono">{n.trade ?? "—"}</td>
                      <td className={cn("text-right font-mono", (n.pnl ?? 0) < 0 ? "text-red-400" : "")} title={n.pnlTitolo}>
                        {usd(n.pnl)}{x.destinazione === "live" && n.pnl != null && n.pnlEtichetta.includes("saldo") && <div className="text-[10px] text-fg-dim">dal saldo</div>}
                      </td>
                    </tr>
                  );
                })}
              </Tabella>
            </Pannello>
          )}
          {chiusi.length > 0 && (
            <Pannello titolo={`CHIUSI · ${chiusi.length}`}>
              <Tabella testa={["CONTO", "ESITO", "DAL → AL", "TRADE", "P&L NETTO", "COSTO", ...(dest === "prop" ? ["PAYOUT"] : [])]}>
                {chiusi.map((x) => {
                  const c = x.versione.corpo;
                  const n = numeri(c, x.destinazione, x.dal_saldo);
                  return (
                    <tr key={x.id} onClick={() => setAperto(x.id)} className="cursor-pointer hover:bg-bg-elevated">
                      <td>{nome(x)}</td>
                      <td>{statoConto(c.esito)}</td>
                      <td className="whitespace-nowrap font-mono text-fg-muted">{c.inizio ?? "—"} → {c.fine ?? "…"}</td>
                      <td className="text-right font-mono">{n.trade ?? "—"}</td>
                      <td className={cn("text-right font-mono", (n.pnl ?? 0) < 0 ? "text-red-400" : "")} title={n.pnlTitolo}>{usd(n.pnl)}</td>
                      <td className="text-right font-mono">{usd(n.costi)}</td>
                      {dest === "prop" && <td className="text-right font-mono">{c.payout_usd ? usd(c.payout_usd) : "—"}</td>}
                    </tr>
                  );
                })}
              </Tabella>
            </Pannello>
          )}
        </>
      )}
    </section>
  );
}

function NuovoConto({ dest, fatto }: { dest: "prop" | "live"; fatto: (id: string) => void }) {
  const qc = useQueryClient();
  const libri = useQuery({ queryKey: ["lab-libri"], queryFn: lab.libri, retry: false, enabled: dest === "prop" });
  const pe = useQuery({ queryKey: ["lab-imp", "prop_eval", undefined], queryFn: () => lab.impostazione("prop_eval"), enabled: dest === "prop" });
  const programmi = (pe.data?.corpo.programmi ?? {}) as Record<string, { nome: string; costo_tentativo?: number | null }>;
  const [prop, setProp] = useState<string | null>(null);
  const [strategie, setStrategie] = useState<string | null>(null);
  const [broker, setBroker] = useState("");
  const [accountId, setAccountId] = useState("");
  const [inizio, setInizio] = useState(oggi());
  const [costo, setCosto] = useState("");
  const [id, setId] = useState<string | null>(null);
  const [nota, setNota] = useState("");
  const [prova, setProva] = useState(false);
  // di partenza la prima prop che ha un book; le versioni e i micro vengono dal book della prop scelta (se ne ha uno)
  const p = prop ?? libri.data?.prop.find((x) => x.book)?.prop ?? "";
  const bk = useQuery({ queryKey: ["lab-imp", "book", p], queryFn: () => lab.book(p), retry: false,
                        enabled: dest === "prop" && !!libri.data?.prop.find((x) => x.prop === p)?.book });
  const s = strategie ?? (dest === "prop" && bk.data ? strategieTesto(bk.data.corpo.strategie) : "");
  const dalBook = dest === "prop" && bk.data && strategie === null;
  const sigla = daTesto(s).map((x) => x.slug.split("_")[0]).join("-");
  const idDefault = `${inizio}_${(dest === "prop" ? p : broker || "live").replace(/[^a-z0-9]/gi, "").toLowerCase()}_${sigla}`.toLowerCase();
  const m = useMutation({
    mutationFn: () => lab.apriConto(id ?? idDefault, dest, {
      ...(dest === "prop" ? { prop: p, prop_eval_versione: pe.data?.versione ?? null } : { broker: broker || null }),
      account_id: accountId || null, book_versione: dalBook ? bk.data!.versione : null, strategie: daTesto(s),
      acquisto: inizio, inizio, esito: "aperto", costo_usd: Number(costo.replace(",", ".")) || 0, prova,
    }, nota),
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ["lab-conti"] }); fatto(c.id); },
  });
  return (
    <Pannello titolo={`APRI UN CONTO ${dest.toUpperCase()}`}>
      <div className="grid gap-2 md:grid-cols-3">
        {dest === "prop" ? (
          <label className="flex flex-col gap-1 text-[11px] text-fg-muted">prop
            <select value={p} onChange={(e) => setProp(e.target.value)} className={input}>
              {Object.entries(programmi).map(([k, x]) => <option key={k} value={k}>{x.nome} ({k})</option>)}
            </select>
          </label>
        ) : (
          <label className="flex flex-col gap-1 text-[11px] text-fg-muted">broker
            <input value={broker} onChange={(e) => setBroker(e.target.value)} className={input} />
          </label>
        )}
        <label className="flex flex-col gap-1 text-[11px] text-fg-muted md:col-span-2">versioni e micro (slug micro, separati da virgola)
          <input value={s} onChange={(e) => setStrategie(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-fg-muted">inizio (e acquisto)
          <input type="date" value={inizio} onChange={(e) => setInizio(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-fg-muted">costo in $ (quanto addebitato)
          <input value={costo} onChange={(e) => setCosto(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-fg-muted">numero del conto (Rithmic), se lo sai
          <input value={accountId} onChange={(e) => setAccountId(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-fg-muted">id del conto
          <input value={id ?? idDefault} onChange={(e) => setId(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-fg-muted md:col-span-2">nota
          <input value={nota} onChange={(e) => setNota(e.target.value)} className={input} />
        </label>
        <label className="flex items-center gap-2 text-[11px] text-fg-muted">
          <input type="checkbox" checked={prova} onChange={(e) => setProva(e.target.checked)} />
          conto di prova (demo): la sentinella lo guarda, ma resta fuori dai totali e dal pass rate
        </label>
      </div>
      <Nota>{dalBook ? `Le versioni e i micro vengono dal book v${bk.data!.versione} di ${p}: il conto lo ricorda.` : "Versioni scritte a mano: il conto non è legato a una versione del book."}</Nota>
      <div className="mt-2 flex items-center gap-2">
        <Bottone primo disabled={!nota.trim() || !s.trim() || m.isPending} onClick={() => m.mutate()}>Apri</Bottone>
        <Avvisi testi={[m.isError ? (m.error as Error).message : null]} />
      </div>
    </Pannello>
  );
}

// Il dettaglio di un conto prende il posto dell'elenco: in testa chi è e i numeri, poi una scheda per volta
// (riepilogo, trade reali, sentinella, file, storia delle versioni).
type SchedaConto = "riepilogo" | "trade" | "sentinella" | "file" | "storia";

function Dettaglio({ id, chiudi }: { id: string; chiudi: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["lab-conto", id], queryFn: () => lab.conto(id), refetchInterval: 60_000 });
  const sent = useQuery({ queryKey: ["lab-conto-sent", id], queryFn: () => lab.storiaConto(id), refetchInterval: 60_000 });
  const [modifica, setModifica] = useState(false);
  const [scheda, setScheda] = useState<SchedaConto>("riepilogo");
  const carica = useMutation({
    mutationFn: async (ff: FileList) => { for (const f of Array.from(ff)) await lab.caricaFileConto(id, f); },
    onSuccess: () => setScheda("file"),
    onSettled: () => { qc.invalidateQueries({ queryKey: ["lab-conto", id] }); qc.invalidateQueries({ queryKey: ["lab-conti"] }); },
  });
  const indietro = (
    <button type="button" onClick={chiudi} className="inline-flex min-h-10 items-center gap-1.5 text-[13px] text-fg-muted hover:text-fg">
      <span aria-hidden>←</span> Tutti i conti
    </button>
  );
  const c = q.data;
  if (!c) return <div className="space-y-2">{indietro}<Avvisi testi={[q.isError ? (q.error as Error).message : null]} /></div>;
  const k = c.versione.corpo;
  const live = c.destinazione === "live";
  const n = numeri(k, c.destinazione, c.dal_saldo);
  const saldo = c.dal_saldo?.foto ? c.dal_saldo : null;
  const avvisi = sent.data?.avvisi ?? [];
  const ultima = sent.data?.foto.at(-1);
  const voci: { key: SchedaConto; label: string }[] = [
    { key: "riepilogo", label: "Riepilogo" }, { key: "trade", label: "Trade reali" },
    { key: "sentinella", label: `Sentinella${avvisi.length ? ` (${avvisi.length})` : ""}` },
    { key: "file", label: `File (${c.file.length})` }, { key: "storia", label: `Storia (${c.versioni.length})` },
  ];
  const fatti = ([["versioni e micro", strategieTesto(k.strategie)], ["book", k.book_versione ? `v${k.book_versione}` : null],
    ["regole prop_eval", k.prop_eval_versione ? `v${k.prop_eval_versione}` : null], ["numero del conto", k.account_id],
    ["acquisto", k.acquisto], ["dal → al", `${k.inizio ?? "—"} → ${k.fine ?? "…"}`], ["P&L lordo", usd(k.pnl_lordo_usd)],
    ...(live && n.costi == null ? [] : [["costo · attivazione", `${usd(k.costo_usd)} · ${usd(k.attivazione_usd)}`]]), ["nota", k.nota || null]] as [string, string | null][])
    .filter(([, v]) => v);
  return (
    <div className="space-y-4">
      {indietro}
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-3 font-mono text-lg text-fg">{c.id} {statoConto(k.esito)}
            {k.prova && <span className="font-sans text-xs text-amber-300">conto di prova</span>}</h3>
          <p className="text-xs text-fg-muted">{k.prop ?? k.broker ?? "—"} · dal {k.inizio ?? "—"}{k.fine ? ` al ${k.fine}` : ""} · versione v{c.versione.n}</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className={cn("inline-flex min-h-10 cursor-pointer items-center rounded border border-border-strong px-3 text-[13px] font-medium text-fg hover:border-accent hover:text-accent",
                               carica.isPending && "opacity-60")}>
            <input type="file" multiple className="sr-only" onChange={(e) => e.target.files?.length && carica.mutate(e.target.files)} />
            {carica.isPending ? "Carico…" : "Carica file"}
          </label>
          <Bottone primo={!modifica} onClick={() => setModifica(!modifica)}>{modifica ? "Annulla" : "Aggiorna"}</Bottone>
        </div>
      </div>
      <Avvisi testi={[carica.isError ? (carica.error as Error).message : null]} />
      {modifica && <Aggiorna c={c} fatto={() => setModifica(false)} />}
      <Dati voci={[
        [<span className={(n.pnl ?? 0) < 0 ? "text-red-400" : ""} title={n.pnlTitolo}>{usd(n.pnl)}</span>,
         <>{n.pnlEtichetta}{n.aperto ? ` · più ${usd(n.aperto)} aperti` : ""}</>],
        [n.trade != null ? `${n.trade}` : "—", (n.tradeDaSaldo ? "trade chiusi dai fill" : "trade") + (n.vinti != null ? ` · ${n.vinti} vinti` : "")],
        [usd(n.costi), n.costiNota ?? "costi"],
        ...(live ? [] : [[usd(k.payout_usd), "payout"] as [ReactNode, string]]),
        ...(ultima ? [[usd(ultima.equity), `dal vivo, ${fa(ultima.ts)}${ultima.distanza != null ? ` · MLL a ${usd(ultima.distanza)}` : ""}`] as [string, string]] : []),
      ]} />
      {saldo?.variazioni_senza_fill?.length ? (
        <Nota>{`Il saldo è cambiato senza un fill: ${saldo.variazioni_senza_fill.map((v) => `${v.importo_usd > 0 ? "+" : ""}${usd(v.importo_usd)} il ${quando(v.ts)}`).join(", ")}. Può essere un deposito, un prelievo o un fill perso: il P&L dal saldo lo include.`}</Nota>
      ) : null}
      <Viste etichetta="Il conto" voci={voci} attiva={scheda} onScegli={setScheda} />
      {scheda === "riepilogo" && <EquityConto id={c.id} />}
      {scheda === "riepilogo" && (
        <dl className="grid max-w-3xl grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-xs">
          {fatti.map(([l, v]) => (
            <div key={l} className="contents"><dt className="text-fg-muted">{l}</dt><dd className="font-mono text-fg [overflow-wrap:anywhere]">{v}</dd></div>
          ))}
        </dl>
      )}
      {scheda === "trade" && <TradeReali id={c.id} />}
      {scheda === "sentinella" && (
        sent.data && (sent.data.foto.length || avvisi.length) ? (
          <div className="space-y-2">
            <p className="text-xs text-fg-muted">{sent.data.foto.length} foto del saldo{ultima ? `, l'ultima ${fa(ultima.ts)}` : ""}</p>
            {avvisi.length > 0 ? <ListaAvvisi avvisi={avvisi.slice(0, 30)} /> : <Stato tono="ok" className="text-xs">Nessun avviso.</Stato>}
          </div>
        ) : <Nota>La sentinella non ha ancora guardato questo conto.</Nota>
      )}
      {scheda === "file" && (
        c.file.length ? (
          <div className="space-y-3">
            <Tabella testa={["FILE", "TIPO", "PESO", "CARICATO"]}>
              {c.file.map((f) => (
                <tr key={f.id}>
                  <td><a href={lab.fileConto(c.id, f.id)} target="_blank" rel="noreferrer" className="font-mono text-accent hover:underline">{f.nome}</a></td>
                  <td className="text-fg-muted">{f.tipo}</td>
                  <td className="text-right font-mono text-fg-muted">{(f.byte / 1024).toFixed(0)} kB</td>
                  <td className="font-mono text-fg-muted">{quando(f.caricato_il)}</td>
                </tr>
              ))}
            </Tabella>
            <div className="flex flex-wrap gap-3">
              {c.file.filter((f) => /\.(png|jpe?g)$/i.test(f.nome)).map((f) => (
                <a key={f.id} href={lab.fileConto(c.id, f.id)} target="_blank" rel="noreferrer">
                  <img src={lab.fileConto(c.id, f.id)} alt={f.nome} className="max-h-64 rounded border border-border" />
                </a>
              ))}
            </div>
          </div>
        ) : <Nota>Nessun file: dashboard, ordini, log e report del grafico si caricano con «Carica file».</Nota>
      )}
      {scheda === "storia" && (
        <Tabella testa={["VERSIONE", "QUANDO", "CHI", "ESITO", "COSA CAMBIA"]}>
          {[...c.versioni].reverse().map((v) => (
            <tr key={v.n}>
              <td className="font-mono">v{v.n}</td>
              <td className="whitespace-nowrap font-mono text-fg-muted">{quando(v.creata_il)}</td>
              <td className="text-fg-muted">{v.autore}</td>
              <td>{statoConto(v.corpo.esito)}</td>
              <td>{v.nota}</td>
            </tr>
          ))}
        </Tabella>
      )}
    </div>
  );
}

function Aggiorna({ c, fatto }: { c: Conto; fatto: () => void }) {
  const qc = useQueryClient();
  const [k, setK] = useState<CorpoConto>(c.versione.corpo);
  const [nota, setNota] = useState("");
  const primaTesto = strategieTesto(c.versione.corpo.strategie);
  const [strategie, setStrategie] = useState(primaTesto);
  const cambiate = strategie.trim() !== primaTesto;
  const num = (x: string) => (x.trim() === "" ? null : Number(x.replace(",", ".")));
  const campo = (l: string, chiave: keyof CorpoConto, tipo: "testo" | "numero" | "data" = "numero") => (
    <label key={chiave} className="flex flex-col gap-1 text-[11px] text-fg-muted">{l}
      <input type={tipo === "data" ? "date" : "text"} value={(k[chiave] as string | number | null) ?? ""}
        onChange={(e) => setK({ ...k, [chiave]: tipo === "numero" ? num(e.target.value) : e.target.value || null })} className={input} />
    </label>
  );
  const m = useMutation({
    mutationFn: () => lab.aggiornaConto(c.id, { ...k, costo_usd: k.costo_usd ?? 0, attivazione_usd: k.attivazione_usd ?? 0,
                                                 payout_usd: k.payout_usd ?? 0, nota: k.nota ?? "",
                                                 // versioni cambiate a mano: il conto non è più legato al book
                                                 strategie: daTesto(strategie), book_versione: cambiate ? null : k.book_versione },
                                        nota, c.versione.n),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["lab-conto", c.id] }); qc.invalidateQueries({ queryKey: ["lab-conti"] }); fatto(); },
  });
  return (
    <div className="space-y-2 rounded border border-border p-2">
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-[11px] text-fg-muted">esito
          <select value={k.esito} onChange={(e) => setK({ ...k, esito: e.target.value as CorpoConto["esito"] })} className={input}>
            {ESITI_CONTO.map((x) => <option key={x}>{x}</option>)}
          </select>
        </label>
        {campo("fine", "fine", "data")}
        {campo("trade", "trade")}{campo("vinti", "vinti")}
        {campo("P&L lordo $", "pnl_lordo_usd")}{campo("P&L netto $", "pnl_netto_usd")}
        {campo("costo $", "costo_usd")}{campo("attivazione $", "attivazione_usd")}
        {c.destinazione !== "live" && campo("payout $ (totale)", "payout_usd")}{campo("numero del conto (Rithmic)", "account_id", "testo")}
        {campo("picco del trailing $ (se va corretto)", "picco_usd")}
        <label className="col-span-2 flex flex-col gap-1 text-[11px] text-fg-muted">versioni e micro (slug micro, separati da virgola)
          <input value={strategie} onChange={(e) => setStrategie(e.target.value)} className={input} />
        </label>
      </div>
      {cambiate && k.book_versione != null && <Nota>{`Cambiando le versioni il conto non è più legato al book v${k.book_versione}.`}</Nota>}
      <label className="flex flex-col gap-1 text-[11px] text-fg-muted">nota del conto
        <input value={k.nota ?? ""} onChange={(e) => setK({ ...k, nota: e.target.value })} className={input} />
      </label>
      <label className="flex items-center gap-2 text-[11px] text-fg-muted">
        <input type="checkbox" checked={!!k.prova} onChange={(e) => setK({ ...k, prova: e.target.checked })} />
        conto di prova (demo): fuori dai totali e dal pass rate
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-fg-muted">cosa cambia (la nota della versione)
        <input value={nota} onChange={(e) => setNota(e.target.value)} className={input} />
      </label>
      <div className="flex items-center gap-2">
        <Bottone primo disabled={!nota.trim() || !daTesto(strategie).length || m.isPending} onClick={() => m.mutate()}>Salva v{c.versione.n + 1}</Bottone>
        <Avvisi testi={[m.isError ? (m.error as Error).message : null]} />
      </div>
    </div>
  );
}

const TONO_FILL: Record<string, ToniStato> = {
  attribuito: "ok", "da verificare": "attenzione", "non attribuito": "problema",
  "in attesa del modello": "attesa", "senza modello": "fuori", "aperte all'avvio": "fuori",
};
const TONO_TRADE: Record<string, ToniStato> = {
  eseguito: "ok", netting: "fuori", mancato: "problema", "non visto": "attesa",
  "solo ingresso": "attenzione", "solo uscita": "attenzione", annullato: "fuori",
};

// i trade reali (fase 2): i fill del conto attribuiti alle strategie con il modello in avanti
function TradeReali({ id }: { id: string }) {
  const q = useQuery({ queryKey: ["lab-conto-trade", id], queryFn: () => lab.tradeConto(id), refetchInterval: 60_000 });
  const x = q.data;
  if (q.isError) return <Avvisi testi={[(q.error as Error).message]} />;
  if (!x) return <p className="text-xs text-fg-muted">carico…</p>;
  if (!x.fill.length) return <Nota>Nessun fill ancora: arrivano dal connettore sul VPS.</Nota>;
  const ora = (s: string) => quando(s);
  const riep = (r: Record<string, number>) => Object.entries(r).map(([k, n]) => `${n} ${k}`).join(" · ");
  return (
    <div className="space-y-3 text-xs">
      {x.trade.length > 0 && (
        <section className="space-y-1">
          <h4 className="text-[13px] font-medium text-fg">Trade del modello <span className="font-normal text-fg-muted">· {riep(x.riepilogo.trade) || "—"}</span></h4>
        <Tabella testa={["STRATEGIA", "TRADE", "LATO", "INGRESSO (MODELLO)", "STATO", "PUNTI MODELLO", "PUNTI REALI", "SCARTO"]}>
          {[...x.trade].reverse().slice(0, 40).map((t) => (
            <tr key={`${t.slug}-${t.giro_id}-${t.n}`}>
              <td className="font-mono">{t.slug}</td><td className="font-mono">#{t.n}</td><td>{t.lato > 0 ? "long" : "short"}</td>
              <td className="whitespace-nowrap font-mono">{t.t_in.replace("T", " ").slice(0, 16)}</td>
              <td><Stato tono={TONO_TRADE[t.stato] ?? "attesa"}>{t.stato}</Stato></td>
              <td className="text-right font-mono">{t.punti_modello}</td>
              <td className="text-right font-mono">{t.punti_reali ?? "—"}</td>
              <td className={cn("text-right font-mono", (t.scarto_punti ?? 0) < 0 ? "text-red-400" : "")}>{t.scarto_punti ?? "—"}</td>
            </tr>
          ))}
        </Tabella>
        </section>
      )}
      <section className="space-y-1">
        <h4 className="text-[13px] font-medium text-fg">Fill del conto <span className="font-normal text-fg-muted">· {riep(x.riepilogo.fill) || "—"}</span></h4>
        {x.senza_modello.length > 0 && <p className="text-fg-muted">Senza modello (fuori dal book): {x.senza_modello.join(", ")}</p>}
      <Tabella testa={["ORA", "SIMBOLO", "QTA", "MICRO", "PREZZO", "ESITO", "STRATEGIE"]}>
        {[...x.fill].reverse().slice(0, 40).map((f, i) => (
          <tr key={i}>
            <td className="whitespace-nowrap font-mono">{ora(f.ts)}{f.incerto ? " ~" : ""}</td>
            <td className="font-mono">{f.tipo === "iniziali" ? (f.posizioni ?? []).map((p) => `${p.simbolo} ${p.qta}`).join(", ") : f.simbolo}</td>
            <td className="font-mono">{f.tipo === "fill" ? `${f.qta_prima} → ${f.qta_dopo}` : ""}</td>
            <td className="text-right font-mono">{f.micro != null ? (f.micro > 0 ? `+${f.micro}` : f.micro) : ""}</td>
            <td className="text-right font-mono">{f.prezzo != null ? `${f.prezzo}${f.prezzo_dal_saldo ? "*" : ""}` : "—"}</td>
            <td title={f.motivo ?? (f.candidati ?? []).join("\n")}><Stato tono={TONO_FILL[f.esito] ?? "attesa"}>{f.esito}</Stato></td>
            <td className="text-fg-muted">{f.strategie.map((s) => `${s.slug} #${s.n} ${s.evento}`).join(", ")}</td>
          </tr>
        ))}
      </Tabella>
      </section>
    </div>
  );
}

