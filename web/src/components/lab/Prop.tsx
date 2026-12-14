// Il tab Prop (02/12/2026): il book in vigore, le versioni con il loro stato per la prop (lab/ingressi.py), la
// prova d'ingresso contro il book, le esclusioni, il simulatore libero e (più avanti) i conti. Le strategie non
// hanno uno stato: quello che si decide qui vale solo per la prop.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, quando, type Book, type PortafoglioLive, type Strategia, type StatoDest, type VoceDest } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Bottone, Nota, Pannello, Tabella, Stato, type ToniStato } from "../gex/ui";
import { BookVista } from "./Book";
import { Simulatore } from "./Simulatore";
import { Conti } from "./Conti";
import { DalVivo } from "./DalVivo";

const TONO: Record<StatoDest, ToniStato> = {
  attiva: "ok", pronta: "ok", "non entra": "problema", "da riprovare": "attenzione", "da provare": "attesa", esclusa: "fuori",
};
const SPIEGA: Record<StatoDest, string> = {
  attiva: "nel book in vigore (per il live: nel portafoglio)",
  pronta: "la prova d'ingresso contro il book in vigore passa: può entrare",
  "non entra": "la prova d'ingresso contro il book in vigore non passa",
  "da riprovare": "la prova è contro un book vecchio, o viene da lab.py",
  "da provare": "nessuna prova d'ingresso",
  esclusa: "esclusa da Mario per questa destinazione",
};
const f2 = (x: number | null | undefined) => (x == null ? "—" : x.toLocaleString("it-IT", { maximumFractionDigits: 2 }));
const input = "rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none";

type Azione = { slug: string; tipo: "prova" | "metti" | "togli" | "escludi" | "riammetti" };

// I riquadri del riepilogo in testa a Prop e Live: un clic porta alla sezione (id) che riassumono.
export function Riquadri({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">{children}</div>;
}

export function Riquadro({ id, titolo, valore, sotto, evidenza = false }: {
  id: string; titolo: string; valore: React.ReactNode; sotto: string; evidenza?: boolean;
}) {
  return (
    <button type="button" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })}
      className={cn("min-w-0 p-4 text-left transition-colors hover:bg-bg-elevated", evidenza ? "bg-amber-950/30" : "bg-bg-panel")}>
      <div className="text-xs text-fg-muted">{titolo}</div>
      <div className="mt-0.5 font-mono text-lg text-fg">{valore}</div>
      <div className="text-xs text-fg-muted">{sotto}</div>
    </button>
  );
}

// In testa al tab: quattro riquadri che riassumono le sezioni sotto e ci portano (book, dal vivo, versioni, conti).
// Le query sono le stesse delle sezioni: react-query non le ripete.
function Riepilogo() {
  const b = useQuery({ queryKey: ["lab-imp", "book", undefined], queryFn: () => lab.book(), retry: false });
  const v = useQuery({ queryKey: ["lab-dal-vivo", "prop"], queryFn: () => lab.dalVivo("prop"), refetchInterval: 60_000 });
  const d = useQuery({ queryKey: ["lab-dest", "prop"], queryFn: () => lab.destinazione("prop"), refetchInterval: 60_000 });
  const c = useQuery({ queryKey: ["lab-conti", "prop"], queryFn: () => lab.conti("prop") });
  const conta = <T extends string>(xs: (T | null | undefined)[]) => xs.reduce<Record<string, number>>((m, x) => (x ? { ...m, [x]: (m[x] ?? 0) + 1 } : m), {});
  const vivo = conta((v.data?.strategie ?? []).map((x) => x.stato));
  const ver = conta((d.data?.versioni ?? []).map((x) => x.stato));
  const t = c.data?.totali;
  const riquadro = (id: string, titolo: string, valore: React.ReactNode, sotto: string, evidenza = false) =>
    <Riquadro id={id} titolo={titolo} valore={valore} sotto={sotto} evidenza={evidenza} />;
  const nVivo = (k: string) => vivo[k] ?? 0;
  const statoVivo = nVivo("critica") ? <Stato tono="problema">{nVivo("critica")} critica</Stato>
    : nVivo("avviso") ? <Stato tono="attenzione">{nVivo("avviso")} {nVivo("avviso") === 1 ? "avviso" : "avvisi"}</Stato>
    : v.data?.strategie.length ? <Stato tono="ok">nessun avviso</Stato> : "—";
  const micro = b.data?.corpo.strategie.reduce((n, x) => n + x.micro, 0) ?? 0;
  return (
    <Riquadri>
      {riquadro("prop-book", "Book in vigore", b.data ? `v${b.data.versione}` : "—",
        b.data ? `${b.data.corpo.strategie.length} versioni · ${micro} micro · ${b.data.corpo.prop}` : "nessun book salvato")}
      {riquadro("prop-dal-vivo", "Dal vivo", statoVivo,
        `${nVivo("buona")} buona · ${nVivo("rodaggio")} rodaggio · ${nVivo("avviso")} avviso · ${nVivo("critica")} critica`,
        nVivo("critica") + nVivo("avviso") > 0)}
      {riquadro("prop-versioni", "Versioni per la prop", `${ver["pronta"] ?? 0} pronte`,
        `${ver["da provare"] ?? 0} da provare · ${ver["da riprovare"] ?? 0} da riprovare · ${ver["non entra"] ?? 0} non entrano`)}
      {riquadro("prop-conti", "Conti", t ? `${t.aperti} aperti` : "—",
        t ? `${t.conti} in tutto${t.pass_rate == null ? "" : ` · pass rate ${t.pass_rate}%`}` : "")}
    </Riquadri>
  );
}

export function PropVista({ apri, impostazioni }: { apri: (slug: string) => void; impostazioni: () => void }) {
  const [sim, setSim] = useState<number | null>(null);
  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="text-xl font-semibold">Prop</h1>
          <p className="text-xs text-fg-muted">il book in vigore, come va dal vivo, le versioni che possono entrare, il simulatore e i conti</p>
        </div>
        <Riepilogo />
      </header>
      <section id="prop-book" className="scroll-mt-4 space-y-3">
        <h2 className="font-mono text-xs tracking-wide text-fg-muted">IL BOOK IN VIGORE</h2>
        <BookVista apri={apri} simulatore={(id) => { setSim(id); document.getElementById("prop-simulatore")?.scrollIntoView({ behavior: "smooth" }); }}
                   impostazioni={impostazioni} />
      </section>
      <div id="prop-dal-vivo" className="scroll-mt-4"><DalVivo /></div>
      <div id="prop-versioni" className="scroll-mt-4"><Versioni apri={apri} dest="prop" /></div>
      <section id="prop-simulatore" className="space-y-3">
        <h2 className="font-mono text-xs tracking-wide text-fg-muted">SIMULATORE <span className="text-fg-dim">· libero: non decide niente, ma ogni simulazione si conta accanto alla prova d'ingresso</span></h2>
        <Simulatore aperta={sim} setAperta={setSim} />
      </section>
      <div id="prop-conti" className="scroll-mt-4"><Conti dest="prop" /></div>
    </div>
  );
}

export function Versioni({ apri, dest }: { apri: (slug: string) => void; dest: "prop" | "live" }) {
  const qc = useQueryClient();
  const d = useQuery({ queryKey: ["lab-dest", dest], queryFn: () => lab.destinazione(dest), refetchInterval: 60_000 });
  const el = useQuery({ queryKey: ["lab-strategie"], queryFn: lab.strategie });
  const bk = useQuery({ queryKey: ["lab-imp", "book", undefined], queryFn: () => lab.book(), retry: false, enabled: dest === "prop" });
  const pf = useQuery({ queryKey: ["lab-imp", "portafoglio_live", undefined], queryFn: () => lab.portafoglio(), retry: false, enabled: dest === "live" });
  const vl = useQuery({ queryKey: ["lab-imp", "verifica_live", undefined], queryFn: () => lab.impostazione("verifica_live"), enabled: dest === "live" });
  const contoMin = ((vl.data?.corpo ?? {}) as { rischio?: { conto_min?: number } }).rischio?.conto_min ?? 100000;
  const per = Object.fromEntries((el.data?.strategie ?? []).map((s) => [s.slug, s])) as Record<string, Strategia>;
  const [azione, setAzione] = useState<Azione | null>(null);
  const [testo, setTesto] = useState<number | null>(null);
  const voci = [...(d.data?.versioni ?? [])].sort((a, b) =>
    (d.data!.stati.indexOf(a.stato) - d.data!.stati.indexOf(b.stato)) || a.slug.localeCompare(b.slug));
  const aggiorna = () => ["lab-dest", "lab-imp", "lab-strategie", "lab-prove"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  return (
    <section className="space-y-3">
      <h2 className="font-mono text-xs tracking-wide text-fg-muted">
        LE VERSIONI PER {dest === "prop" ? "LA PROP" : "IL LIVE"}{" "}
        {dest === "prop" && d.data?.book && <span className="text-fg-dim">· prova d'ingresso contro il book v{d.data.book.versione} su {d.data.book.prop}</span>}
        {dest === "live" && d.data?.prova_possibile && <span className="text-fg-dim">· prova d'ingresso contro il portafoglio {d.data.book ? `v${d.data.book.versione}` : "v0 (vuoto)"}</span>}
        {d.data && !d.data.prova_possibile && <span className="text-fg-dim">· la prova d'ingresso non si fa ancora (verifica_live è una bozza)</span>}
      </h2>
      <Avvisi testi={[d.isError ? (d.error as Error).message : null]} />
      <div className="rounded border border-border bg-bg-panel p-2">
        <Tabella testa={["STRATEGIA · VERSIONE", "STATO", "ULTIMA PROVA", "SIMULAZIONI", "OOS: N", "PF", "t", ""]}>
          {voci.map((v) => {
            const o = per[v.slug]?.numeri?.oos;
            const u = v.ultima_prova;
            return (
              <tr key={v.slug} className={cn("align-top", azione?.slug === v.slug && "bg-bg-elevated")}>
                <td className="cursor-pointer" onClick={() => apri(v.slug)}>
                  <div className="font-mono text-fg">{v.versione.strategia_titolo} <span className="text-accent">· {v.versione.nome}</span></div>
                  <div className="text-[11px] text-fg-muted">{v.slug}{v.micro ? ` · ${v.micro} micro nel ${dest === "prop" ? "book" : `portafoglio, scalino ${v.scalino ?? 1}`}` : ""}{v.passo !== "oos" ? ` · passo ${v.passo}` : ""}</div>
                </td>
                <td title={SPIEGA[v.stato]}>
                  <Stato tono={TONO[v.stato]} className="font-mono">{v.stato}</Stato>
                  {v.deroga && <div className="text-[11px] text-amber-300" title={v.deroga}>entrata con deroga</div>}
                  {v.esclusione && <div className="max-w-56 text-[11px] text-fg-dim">{v.esclusione.nota}</div>}
                </td>
                <td>
                  {u ? (
                    <button onClick={() => setTesto(testo === u.id ? null : u.id)} className="text-left hover:underline">
                      <span className={u.esito === "passa" ? "text-green-400" : "text-red-400"}>{u.esito}</span>
                      <span className="text-fg-muted"> · {u.storico ? "lab.py" : `${dest === "prop" ? "book" : "portafoglio"} v${u.book_versione}`}</span>
                      {u.via && <span className="text-fg-dim"> · via {u.via}</span>}
                      <div className="text-[11px] text-fg-dim">#{u.id} · {quando(u.creata_il)}{v.prove > 1 ? ` · ${v.prove} prove` : ""}</div>
                    </button>
                  ) : <span className="text-fg-dim">—</span>}
                </td>
                {(                                     // prop: le simulazioni delle prop; live: quelle del conto personale
                  <td className="text-right font-mono" title={dest === "prop" ? "simulazioni delle prop che hanno incluso la versione" : "simulazioni del conto personale che hanno incluso la versione"}>
                    {v.simulazioni || "—"}
                    {u && !u.storico && <div className="text-[11px] text-fg-dim">{u.simulazioni_prima} prima della prova</div>}
                  </td>
                )}
                <td className="text-right font-mono">{o?.n ?? "—"}</td>
                <td className="text-right font-mono">{f2(o?.pf)}</td>
                <td className="text-right font-mono">{f2(o?.t)}</td>
                <td className="whitespace-nowrap text-right">
                  <Bottoni v={v} dest={dest} prova={!!d.data?.prova_possibile} scegli={(tipo) => setAzione({ slug: v.slug, tipo })} />
                </td>
              </tr>
            );
          })}
        </Tabella>
        {d.isSuccess && voci.length === 0 && <p className="p-3 text-xs text-fg-dim">Nessuna versione viva con un OOS.</p>}
        <Nota>{dest === "prop"
          ? "Lo stato è del Lab, calcolato: la prova d'ingresso si fa contro il book in vigore, una volta per versione del book. Una versione nuova entra nel book con una prova passata, oppure con una deroga scritta (resta sulla voce)."
          : "Lo stato per il live è del Lab, calcolato, ed è indipendente da quello per la prop: una versione può essere attiva nel book e da provare (o esclusa) per il live. La prova d'ingresso live si fa contro il portafoglio in vigore (v0 se non c'è): edge sull'IS, dal vivo della fase 3, bilancio di rischio sul conto. Una versione entra nel portafoglio con una prova passata, oppure con una deroga scritta."}</Nota>
      </div>
      {azione && (dest === "live" ? !pf.isLoading : bk.data) && (
        <Pannello titolo={<span>{TITOLO[azione.tipo]} · <span className="text-fg">{azione.slug}</span></span>}>
          <Modulo key={`${azione.slug}-${azione.tipo}`} azione={azione} voce={voci.find((x) => x.slug === azione.slug)!} dest={dest}
                  book={dest === "prop" ? (bk.data?.corpo ?? null) : null} bookVersione={dest === "prop" ? (bk.data?.versione ?? 0) : (pf.data?.versione ?? 0)}
                  portafoglio={dest === "live" ? (pf.data?.corpo ?? { conto: contoMin, deciso_il: new Date().toISOString().slice(0, 10), attivo_dal: null, strategie: [] }) : null}
                  chiudi={() => setAzione(null)} fatto={(id) => { aggiorna(); setAzione(null); if (id) setTesto(id); }} />
        </Pannello>
      )}
      {testo !== null && <TestoProva id={testo} dest={dest} chiudi={() => setTesto(null)} />}
    </section>
  );
}

const TITOLO: Record<Azione["tipo"], string> = {
  prova: "PROVA D'INGRESSO", metti: "Metti nel book", togli: "TOGLI DAL BOOK", escludi: "Escludi",
  riammetti: "Riammetti",
};

function Bottoni({ v, dest, prova, scegli }: { v: VoceDest; dest: string; prova: boolean; scegli: (t: Azione["tipo"]) => void }) {
  const b = (t: Azione["tipo"], l: string, primo = false) => <Bottone key={t} primo={primo} onClick={() => scegli(t)}>{l}</Bottone>;
  if (dest === "live" && !prova && v.stato !== "attiva") {     // verifica_live bozza: solo escludere e riammettere
    return (
      <span className="flex justify-end gap-1">
        {v.stato === "esclusa" ? b("riammetti", "Riammetti") : <>
          <Bottone disabled title="verifica_live è una bozza">Prova</Bottone>
          {b("escludi", "Escludi")}</>}
      </span>
    );
  }
  if (dest === "live") {
    switch (v.stato) {
      case "attiva": return <span className="flex justify-end gap-1">{b("togli", "Togli")}</span>;
      case "esclusa": return <span className="flex justify-end gap-1">{b("riammetti", "Riammetti")}</span>;
      case "pronta": return <span className="flex justify-end gap-1">{b("metti", "Metti nel portafoglio", true)}{b("escludi", "Escludi")}</span>;
      case "non entra": return <span className="flex justify-end gap-1">{b("metti", "Con deroga")}{b("escludi", "Escludi")}</span>;
      default: return <span className="flex justify-end gap-1">{b("prova", "Prova", true)}{b("metti", "Con deroga")}{b("escludi", "Escludi")}</span>;
    }
  }
  switch (v.stato) {
    case "attiva": return <span className="flex justify-end gap-1">{b("togli", "Togli")}</span>;
    case "esclusa": return <span className="flex justify-end gap-1">{b("riammetti", "Riammetti")}</span>;
    case "pronta": return <span className="flex justify-end gap-1">{b("metti", "Metti nel book", true)}{b("escludi", "Escludi")}</span>;
    case "non entra": return <span className="flex justify-end gap-1">{b("metti", "Con deroga")}{b("escludi", "Escludi")}</span>;
    default: return <span className="flex justify-end gap-1">{b("prova", "Prova", true)}{b("metti", "Con deroga")}{b("escludi", "Escludi")}</span>;
  }
}

function Modulo({ azione, voce, dest, book: libro, bookVersione, portafoglio, chiudi, fatto }: {
  azione: Azione; voce: VoceDest; dest: "prop" | "live"; book: Book | null; bookVersione: number;
  portafoglio: PortafoglioLive | null; chiudi: () => void; fatto: (id?: number) => void;
}) {
  const book: Book = libro ?? { prop: "", deciso_il: "", attivo_dal: null, strategie: [] };   // il live non ha book
  const live = dest === "live";
  const pf: PortafoglioLive = portafoglio ?? { conto: 0, deciso_il: "", attivo_dal: null, strategie: [] };
  const voci = live ? pf.strategie : book.strategie;
    const [micro, setMicro] = useState("1");
  const [nota, setNota] = useState("");
  const [deroga, setDeroga] = useState("");
  const serveDeroga = azione.tipo === "metti" && voce.stato !== "pronta";
  const m = useMutation({
    mutationFn: async (): Promise<number | undefined> => {
      const n = Number(micro.replace(",", "."));
      switch (azione.tipo) {
        case "prova": return (await lab.nuovaProva(dest, voce.slug, n)).id;
        case "escludi": await lab.escludi(dest, voce.slug, true, nota); return;
        case "riammetti": await lab.escludi(dest, voce.slug, false, nota); return;
        case "metti": {
          const x = { slug: voce.slug, micro: n, ...(live ? { scalino: 1 } : {}), ...(serveDeroga ? { deroga: deroga.trim() } : {}) };
          if (live) await lab.salvaImpostazione("portafoglio_live", { ...pf, strategie: [...pf.strategie, x] }, nota, bookVersione);
          else await lab.salvaImpostazione("book", { ...book, strategie: [...book.strategie, x] }, nota, bookVersione);
          return;
        }
        case "togli":
          if (live) await lab.salvaImpostazione("portafoglio_live", { ...pf, strategie: pf.strategie.filter((x) => x.slug !== voce.slug) }, nota, bookVersione);
          else await lab.salvaImpostazione("book", { ...book, strategie: book.strategie.filter((x) => x.slug !== voce.slug) }, nota, bookVersione);
          return;
      }
    },
    onSuccess: (id) => fatto(id),
  });
  const microOk = Number(micro.replace(",", ".")) > 0;
  const pronto = (azione.tipo === "prova" ? microOk : !!nota.trim()) && (azione.tipo !== "metti" || microOk)
    && (!serveDeroga || !!deroga.trim()) && !(azione.tipo === "togli" && voci.length < 2);
  const spiega: Record<Azione["tipo"], string> = live ? {
    prova: `Contro il portafoglio v${bookVersione}${voci.length ? ` (${voci.map((x) => `${x.slug} ${x.micro}`).join(", ")})` : " (vuoto)"} sul conto da ${pf.conto.toLocaleString("it-IT")} $: edge sull'IS, dal vivo della fase 3, bilancio di rischio con il portafoglio a size piena. Resta scritta, e contro questo portafoglio non si rifà. ${voce.simulazioni} simulazioni del conto personale l'avevano già inclusa.`,
    metti: serveDeroga
      ? `Il portafoglio diventa v${bookVersione + 1}. La versione non ha una prova live passata contro il portafoglio v${bookVersione}: serve una deroga, che resta scritta sulla voce. Parte dallo scalino 1.`
      : `Il portafoglio diventa v${bookVersione + 1}: la prova live contro il portafoglio v${bookVersione} passa. I micro sono la size piena; parte dallo scalino 1.`,
    togli: voci.length < 2 ? "È l'unica versione del portafoglio: un portafoglio vuoto non si salva." : `Il portafoglio diventa v${bookVersione + 1}, senza ${voce.slug}.`,
    escludi: "Per il live no: non si prova e non entra finché non la riammetti. Non cambia niente della strategia né della prop.",
    riammetti: "Torna fra le versioni che si possono provare per il live.",
  } : {
    prova: `Contro il book v${bookVersione} (${book.strategie.map((x) => `${x.slug} ${x.micro}`).join(", ")}) su ${book.prop}: via A da sola, oppure alza il pass rate del book. Ci vuole circa un minuto; resta scritta, e contro questo book non si rifà. ${voce.simulazioni} simulazioni l'avevano già inclusa.`,
    metti: serveDeroga
      ? `Il book diventa v${bookVersione + 1}. La versione non ha una prova passata contro il book v${bookVersione}: serve una deroga, che resta scritta sulla voce (entrata senza criterio).`
      : `Il book diventa v${bookVersione + 1}: la prova d'ingresso contro il book v${bookVersione} passa.`,
    togli: book.strategie.length < 2 ? "È l'unica versione del book: un book vuoto non si salva." : `Il book diventa v${bookVersione + 1}, senza ${voce.slug}. Le altre versioni restano come sono.`,
    escludi: `Per ${dest === "prop" ? "la prop" : "il live"} no: non si prova e non entra finché non la riammetti. Non cambia niente della strategia né dell'altra destinazione.`,
    riammetti: `Torna fra le versioni che si possono provare per ${dest === "prop" ? "la prop" : "il live"}.`,
  };
  return (
    <div className="space-y-3">
      <Nota>{spiega[azione.tipo]}</Nota>
      <div className="flex flex-wrap items-end gap-2">
        {(azione.tipo === "prova" || azione.tipo === "metti") && (
          <label className="flex flex-col gap-1 text-[11px] text-fg-muted">micro
            <input value={micro} onChange={(e) => setMicro(e.target.value)} className={cn(input, "w-20")} />
          </label>
        )}
        {azione.tipo !== "prova" && (
          <label className="flex min-w-72 flex-1 flex-col gap-1 text-[11px] text-fg-muted">nota{azione.tipo === "metti" || azione.tipo === "togli" ? ` (la nota della versione nuova del${live ? " portafoglio" : " book"})` : ""}
            <input value={nota} onChange={(e) => setNota(e.target.value)} className={input} />
          </label>
        )}
        {serveDeroga && (
          <label className="flex min-w-72 flex-1 flex-col gap-1 text-[11px] text-amber-300">deroga: perché entra senza una prova passata
            <input value={deroga} onChange={(e) => setDeroga(e.target.value)} className={input} />
          </label>
        )}
        <Bottone primo disabled={!pronto || m.isPending} onClick={() => m.mutate()}>
          {m.isPending ? (azione.tipo === "prova" ? "Prova in corso…" : "…") : "Conferma"}
        </Bottone>
        <Bottone onClick={chiudi} disabled={m.isPending}>Annulla</Bottone>
      </div>
      <Avvisi testi={[m.isError ? (m.error as Error).message : null]} />
    </div>
  );
}

function TestoProva({ id, dest, chiudi }: { id: number; dest: string; chiudi: () => void }) {
  const p = useQuery({ queryKey: ["lab-prove", id], queryFn: () => lab.prova(dest, id) });
  const x = p.data;
  return (
    <Pannello titolo={<span>PROVA D'INGRESSO #{id} {x && <>· {x.slug} · <span className={x.esito === "passa" ? "text-green-400" : "text-red-400"}>{x.esito}</span></>}
      <button onClick={chiudi} className="ml-3 text-fg-dim hover:text-fg">chiudi</button></span>}>
      <Avvisi testi={[p.isError ? (p.error as Error).message : null]} />
      <Avvisi tono="attenzione" testi={x?.avvisi ?? []} />
      {x && (
        <>
          <p className="mb-2 text-[11px] text-fg-muted">
            {x.storico ? "lab.py (storico)" : `contro ${dest === "live" ? "il portafoglio" : "il book"} v${x.book_versione}`} · {x.micro ? `${x.micro} micro · ` : ""}
            {x.autore} · {quando(x.creata_il)}{!x.storico && ` · dopo ${x.simulazioni_prima} simulazioni con la versione`}
          </p>
          {x.nota && <p className="mb-2 text-xs text-fg">{x.nota}</p>}
          {x.output && <pre className="max-h-[480px] overflow-auto whitespace-pre rounded bg-bg p-3 font-mono text-[11px] text-fg-muted scrollbar-thin">{x.output}</pre>}
        </>
      )}
    </Pannello>
  );
}
