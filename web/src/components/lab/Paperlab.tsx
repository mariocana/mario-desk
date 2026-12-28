// Il tab Paperlab (10/12/2026, fase 8 del piano del live), in due viste (la vista Idee è tolta il 16/12):
// - Seed: i genomi fatti di pezzi delle strategie con il Python nel motore, in paper solo sui giorni dopo la loro
//   nascita (lab/paperlab.py). Non promuove niente: un CANDIDATE si propone, e l'idea che ne nasce riparte da s1
//   con i genomi provati nel k della famiglia.
// - Strategie: lo stesso per le strategie di Mario (lo storico): quelle del book, quelle in panchina e quelle a cui
//   manca ancora il Python del motore.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, quando, type Genoma, type Panchina as VocePanchina, type StatoGenoma, type Strategia, type TradeCambiato } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { ConfrontoAperto, TONO as TONO_VIVO, colorePct, n1, usd as usdVivo } from "./DalVivo";
import { Avvisi, Bottone, Dati, N, Pannello, Tabella, Stato, Viste, type ToniStato } from "../gex/ui";

const TONO: Record<StatoGenoma, ToniStato> = { SEED: "attesa", WATCH: "attenzione", CANDIDATE: "ok", RETIRED: "fuori" };
const usd = (x: number | null | undefined) =>
  x == null ? "—" : `${x < 0 ? "−" : x > 0 ? "+" : ""}$${Math.abs(x).toLocaleString("it-IT", { maximumFractionDigits: 0 })}`;
const f = (x: number | null | undefined, d = 2) => (x == null ? "—" : x.toLocaleString("it-IT", { maximumFractionDigits: d }));
// 2026-12-14 → 14/12 (con l'anno se non è questo)
const breve = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}${d.slice(0, 4) === String(new Date().getFullYear()) ? "" : `/${d.slice(2, 4)}`}`;
// la colonna e il riquadro dell'ultimo giorno calcolato: la data se è la stessa per tutti
function ultimoGiorno(date: (string | null | undefined)[]) {
  const d = [...new Set(date.filter((x): x is string => !!x))];
  return d.length === 1
    ? { colonna: `IL ${breve(d[0])}`, riquadro: `il ${breve(d[0])}` }
    : { colonna: "ULTIMO GIORNO", riquadro: "nell'ultimo giorno di ciascun mercato" };
}

const REPLICA = {
  "non registrata": ["replica non verificata", "Nessuna replica di MultiCharts registrata: il Python del motore potrebbe fare trade diversi da quelli del backtest."],
  "non superata": ["replica non superata", "La replica c'è ma non torna: il Python del motore non rifà il report di MultiCharts."],
} as const;

const input = "h-10 rounded border border-border-strong bg-bg px-2 font-mono text-xs focus:border-accent focus:outline-none";

type VistaPaperlab = "seed" | "strategie";

export function Paperlab() {
  const [vista, setVista] = useState<VistaPaperlab>("seed");
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Paperlab</h1>
      <Viste etichetta="Viste del Paperlab" attiva={vista} onScegli={setVista}
        voci={[{ key: "seed", label: "Seed" }, { key: "strategie", label: "Strategie" }]} />
      {vista === "seed" && <Seed />}
      {vista === "strategie" && <InAvanti />}
    </div>
  );
}

function Seed() {
  const [ritirati, setRitirati] = useState(false);
  const [aperto, setAperto] = useState<string | null>(null);
  const d = useQuery({ queryKey: ["lab-paperlab", ritirati], queryFn: () => lab.paperlab(ritirati), refetchInterval: 60_000 });
  const x = d.data;
  const ordine: StatoGenoma[] = ["CANDIDATE", "WATCH", "SEED", "RETIRED"];
  const genomi = [...(x?.genomi ?? [])].sort((a, b) =>
    (ordine.indexOf(a.stato) - ordine.indexOf(b.stato)) || ((b.metriche?.llr ?? 0) - (a.metriche?.llr ?? 0)));
  const vivi = genomi.filter((g) => g.stato !== "RETIRED" || g.pinned);

  const candidati = genomi.filter((g) => g.stato === "CANDIDATE").length;
  const giorno = ultimoGiorno(x?.giri.map((g) => g.dati_al) ?? []);
  const alDi = (mercato: string) => x?.giri.find((g) => g.mercato === mercato)?.dati_al;
  const nonFatti = (x?.thread?.esito?.giri ?? []).filter((g) => g.esito === "saltato" || g.esito === "errore")
    .map((g) => `giro ${g.mercato} ${g.esito === "saltato" ? "saltato" : "in errore"}: ${g.motivo ?? "motivo non detto"}`);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-xs text-fg-muted">I genomi: pezzi delle strategie con il Python ricombinati, in paper dal giorno dopo la nascita.</p>
          <p className="flex flex-wrap gap-x-3 text-xs text-fg-muted">
            <span>generazione {x?.generazione?.n ?? "—"}{x?.generazione && ` · dati fino al ${x.generazione.per_giorno} · ${x.generazione.autore}, ${quando(x.generazione.il)}`}</span>
            <span>la prossima al prossimo giorno di dati</span>
            {x?.giri.map((g) => (
              <span key={g.mercato} title={g.errore ?? undefined}>
                <Stato tono={g.esito !== "ok" ? "problema" : g.vecchio ? "attenzione" : "ok"}>
                  {g.mercato} {g.esito === "ok" ? `fino al ${g.al}` : "errore"}{g.vecchio ? " · dati vecchi" : ""}
                </Stato>
              </span>
            ))}
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-fg-muted">
          <input type="checkbox" className="h-4 w-4 accent-accent" checked={ritirati} onChange={(e) => setRitirati(e.target.checked)} />mostra i ritirati
        </label>
      </header>
      <Avvisi testi={[d.isError ? (d.error as Error).message : null,
                      x?.thread?.errore ? `il thread del Paperlab: ${x.thread.errore}` : null, ...nonFatti]} />
      {x && (
        <>
          <Dati voci={[
            [usd(x.oggi), giorno.riquadro],
            [usd(x.netto), `tutto, su ${x.trade} trade`],
            [<Stato tono="ok">{candidati} CANDIDATE</Stato>, `per caso se ne aspettano ≈ ${f(x.falsi_attesi, 1)}`],
            [x.genomi_provati, `genomi provati, test al ${Math.round(x.soglie.alfa * 100)}%`],
          ]} />
        </>
      )}
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-[999_1_640px] space-y-4">
          {ordine.map((st) => {
            const gs = genomi.filter((g) => g.stato === st);
            return gs.length > 0 && (
              <section key={st} aria-label={st}>
                <h2 className="mb-2 flex items-baseline gap-2 text-sm font-semibold">
                  <Stato tono={TONO[st]} className="font-mono">{st}</Stato><span className="text-xs font-normal text-fg-muted">{gs.length}</span>
                </h2>
                <div className="rounded border border-border bg-bg-panel p-2">
                  <Tabella testa={["GENOMA", "MERCATO", "TRADE", "WIN", "PF", "NETTO", "MAX DD", "LLR", giorno.colonna]}>
                    {gs.map((g) => <Riga key={g.id} g={g} al={alDi(g.mercato)} soglie={x!.soglie} aperto={aperto === g.id}
                                         apri={() => setAperto(aperto === g.id ? null : g.id)} />)}
                  </Tabella>
                </div>
              </section>
            );
          })}
          {d.isSuccess && genomi.length === 0 && <p className="text-xs text-fg-dim">Nessun genoma: la generazione 0 nasce al primo giro del Lab.</p>}
          {d.isSuccess && vivi.length > 0 && vivi.every((g) => !g.metriche?.trade) &&
            <p className="text-xs text-fg-dim">Nessun trade ancora: i genomi sono in paper dal giorno dopo la loro nascita.</p>}
        </div>
        {aperto && (
          <aside className="min-w-0 flex-[1_1_440px] lg:sticky lg:top-4">
            <Dettaglio key={aperto} id={aperto} chiudi={() => setAperto(null)} />
          </aside>
        )}
      </div>
    </div>
  );
}

// Strategie (15/12/2026): il modello in avanti (lab/modello.py) sui giorni nuovi, per 1 micro al netto di
// commissione e slippage: le strategie dello storico, con quelle del book e quelle a cui manca il Python (senza
// modello: il motore non legge l'EasyLanguage).
type RigaAvanti = { slug: string; titolo: string; mercato: string | null; p: VocePanchina | null };

function InAvanti() {
  const d = useQuery({ queryKey: ["lab-panchina"], queryFn: lab.panchina, refetchInterval: 300_000 });
  const el = useQuery({ queryKey: ["lab-strategie"], queryFn: lab.strategie });
  const [aperta, setAperta] = useState<number | null>(null);
  const [cambiate, setCambiate] = useState<number | null>(null);
  const storico = (c: string) => c === "storico";
  const conModello = (d.data?.strategie ?? []).filter((p) => storico(p.catena));
  const righe: RigaAvanti[] = conModello.map((p) => ({ slug: p.slug, titolo: p.titolo, mercato: p.mercato, p }));
  const viste = new Set(righe.map((r) => r.slug));   // le strategie dello storico senza un modello: manca il Python
  for (const x of (el.data?.strategie ?? []) as Strategia[])
    if (storico(x.catena) && !viste.has(x.slug)) righe.push({ slug: x.slug, titolo: x.titolo, mercato: x.mercato, p: null });
  const peso = (r: RigaAvanti) => (r.p?.tipo === "book" ? 0 : r.p ? 1 : 2);
  righe.sort((a, b) => peso(a) - peso(b) || a.slug.localeCompare(b.slug) || (a.p?.tipo ?? "").localeCompare(b.p?.tipo ?? ""));
  const senza = righe.filter((r) => !r.p).length;
  const giorno = ultimoGiorno(conModello.map((p) => p.al));
  const thread = d.data?.thread;
  // del thread solo le strategie di questa tabella, una riga per motivo (un datalake fermo le salta tutte)
  const perMotivo = new Map<string, string[]>();
  for (const e of thread?.esito ?? [])
    if (e.slug && viste.has(e.slug) && (e.esito === "saltato" || e.esito === "errore")) {
      const k = `${e.esito === "saltato" ? "giro saltato" : "giro in errore"}: ${e.motivo ?? "motivo non detto"}`;
      perMotivo.set(k, [...(perMotivo.get(k) ?? []), e.slug]);
    }
  const nonFatti = [...perMotivo].map(([k, slugs]) => `${k} (${slugs.join(", ")})`);
  const dove = (r: RigaAvanti) => {
    const p = r.p;
    if (!p) return <Stato tono="fuori">manca il Python</Stato>;
    if (p.esito === "errore") return <span title={p.errore ?? undefined}><Stato tono="problema">errore</Stato></span>;
    if (p.tipo === "book") {
      const di = p.props.length ? p.props.join(", ") : "nessuna prop (fuori dai book)";
      return <span title={`nel book di ${di} · il modello parte dal ${p.dal}`}><Stato tono="ok">book {p.props.length ? p.props.join(", ") + " " : ""}{breve(p.dal)}</Stato></span>;
    }
    if (p.fino) return <span title={`in panchina fino al ${p.fino}`}><Stato tono="fuori">{`panchina fino ${breve(p.fino)}`}</Stato></span>;
    return <span className="text-fg-muted" title={`in panchina dal ${p.dal}`}>panchina {breve(p.dal)}</span>;
  };
  return (
    <section aria-label="strategie" className="space-y-2">
      <p className="text-xs text-fg-muted">
        {`Le tue strategie: quelle nel book di una prop (la prop è nella colonna Dove) con il loro modello in avanti, le altre in panchina sui giorni nuovi, per 1 micro al netto di commissione (commissioni_base) e slippage.${senza ? ` ${senza} non hanno ancora il Python del motore: senza, il modello non gira.` : ""} `}
        Non decide niente: una che va bene qui riparte da s1, e sceglierne la migliore fra tante è già un test multiplo.
        {" "}In avanti contro il backtest: per chi ha un OOS, il modello in avanti contro i percorsi ricampionati del suo OOS, con le soglie di stato della prop; i costi sono quelli della prop del book se la strategia è in un book, altrimenti commissioni_base; apri la riga per il ventaglio e le tabelle. Chi non ha un OOS, o non ha ancora trade in avanti, ha un trattino.
      </p>
      <Avvisi testi={[d.isError ? (d.error as Error).message : null, el.isError ? (el.error as Error).message : null,
                      thread?.errore ? `il thread del modello in avanti: ${thread.errore}` : null, ...nonFatti]} />
      {righe.length > 0 && (
        <div className="rounded border border-border bg-bg-panel p-2 [&_td]:!px-1 [&_th]:!px-1 [&_th]:whitespace-nowrap">
          <Tabella testa={["STRATEGIA", "DOVE", "TRADE", "WIN", "PF", "NETTO", "MAX DD", giorno.colonna, "DATI", "IN AVANTI", "ULTIMI N", "DRAWDOWN", "VENTAGLIO"]}>
            {righe.flatMap((r) => {
              const p = r.p;
              const conOos = !!p?.confronto;
              const c = p?.confronto?.trade ? p.confronto : null;     // zero trade in avanti: trattini, non 51° e rodaggio
              const w = c?.finestra;
              const mid = p?.modello_id;
              const su = mid != null && aperta === mid;
              const riga = (
                <tr key={p ? p.modello_id : r.slug} className={cn("align-top", !p && "text-fg-dim", su && "bg-accent/5")}>
                  <td>
                    {conOos && mid != null ? (
                      <button type="button" onClick={() => setAperta(su ? null : mid)} aria-expanded={su} className="text-left hover:text-accent hover:underline">
                        <div className={cn("text-xs", su && "text-accent")}>{r.titolo}</div>
                      </button>
                    ) : <div className="text-xs">{r.titolo}</div>}
                    <div className="font-mono text-[11px] text-fg-dim [overflow-wrap:anywhere]">{r.mercato && <span className="text-fg-muted">{r.mercato} · </span>}{r.slug}</div>
                    {p && p.replica !== "ok" && (
                      <div className="text-[11px]" title={REPLICA[p.replica][1]}><Stato tono="attenzione">{REPLICA[p.replica][0]}</Stato></div>
                    )}
                    {!!p?.cambiati?.length && (
                      <button type="button" aria-expanded={cambiate === mid} onClick={() => setCambiate(cambiate === mid ? null : mid!)}
                              className="block py-0.5 text-left text-[11px] hover:underline">
                        <SegnoCambiati voci={p.cambiati} />
                      </button>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-[11px]">{dove(r)}</td>
                  <N>{p ? <>{p.trade}{p.aperti > 0 && <span className="text-fg-dim"> +{p.aperti}</span>}</> : "—"}</N>
                  <N>{p?.vinti_pct == null ? "—" : `${f(p.vinti_pct, 0)}%`}</N>
                  <N>{f(p?.pf)}</N>
                  <N>{p ? usd(p.netto) : "—"}</N>
                  <N>{p ? usd(p.max_dd ? -p.max_dd : 0) : "—"}</N>
                  <td className="whitespace-nowrap text-right font-mono tabular-nums" title={p?.al ? `il ${p.al}` : undefined}>{p ? usd(p.oggi) : "—"}</td>
                  <td className="whitespace-nowrap font-mono text-[11px]" title={p?.al ? `dati fino al ${p.al}${p.vecchio ? ": dovevano essere più avanti" : ""}` : undefined}>
                    {p?.vecchio && p.al ? <Stato tono="attenzione">{breve(p.al)} vecchi</Stato> : p?.al && p.al >= p.dal ? breve(p.al) : p ? "—" : ""}
                  </td>
                  <td className="whitespace-nowrap" title={c ? `OOS ${c.oos} · costi: ${c.prop ? `la prop ${c.prop} del book` : "commissioni_base"}` : conOos ? "nessun trade in avanti: niente da confrontare" : "nessun backtest OOS"}>
                    {!c ? <span className="text-fg-dim">—</span>
                      : c.stato ? <><Stato tono={TONO_VIVO[c.stato]} className="font-mono">{c.stato}</Stato>
                          {c.prima && c.prima !== c.stato && <div className="text-[11px] text-fg-dim">prima: {c.prima}</div>}</>
                      : <span className="text-[11px] text-fg-dim">senza soglie</span>}
                  </td>
                  <N>
                    {w ? <><div>{usdVivo(w.vivo)}</div><div className={cn("text-[11px]", colorePct(w.percentile))} title={`ultimi ${w.n} trade`}>{n1(w.percentile)}°</div></> : <span className="text-fg-dim">—</span>}
                  </N>
                  <N>
                    {c ? <><div>{usdVivo(c.drawdown.attuale)}</div>{c.drawdown.percentile != null && <div className={cn("text-[11px]", colorePct(100 - c.drawdown.percentile))}>{n1(c.drawdown.percentile)}°</div>}</> : <span className="text-fg-dim">—</span>}
                  </N>
                  <N>{c?.ventaglio != null ? `${n1(c.ventaglio)}°` : <span className="text-fg-dim">—</span>}</N>
                </tr>
              );
              const righeDi = [riga];
              if (mid != null && cambiate === mid && p?.cambiati?.length)
                righeDi.push(<tr key={`${mid}-cambiati`}><td colSpan={13}><Cambiati voci={p.cambiati} /></td></tr>);
              if (su) righeDi.push(<tr key={`${mid}-dettaglio`}><td colSpan={13} className="!p-0 pt-2"><ConfrontoAperto modelloId={mid!} /></td></tr>);
              return righeDi;
            })}
          </Tabella>
        </div>
      )}
      {d.isSuccess && righe.length === 0 && <p className="text-xs text-fg-dim">Niente ancora: arrivano al prossimo giro del modello.</p>}
    </section>
  );
}

// I trade chiusi che il modello ha cambiato (lab/modello.storia_cambiati): restano anche dopo i giri "ok".
const quanti = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`;
const momento = (t: string) => `${breve(t)} ${t.slice(11, 16)}`;

function SegnoCambiati({ voci }: { voci: TradeCambiato[] }) {
  const veri = voci.filter((v) => !v.vecchio_difetto).length;
  return veri
    ? <Stato tono="problema">{quanti(veri, "trade chiuso cambiato", "trade chiusi cambiati")}</Stato>
    : <span className="text-fg-dim">{quanti(voci.length, "chiusura provvisoria corretta", "chiusure provvisorie corrette")}</span>;
}

function Cambiati({ voci }: { voci: TradeCambiato[] }) {
  const lato = (v: TradeCambiato, x: TradeCambiato["prima"], manca: string) =>
    x ? `uscita ${momento(x.t_out)} · prezzo ${f(x.p_out)} · ${f(x.punti)} punti${v.prima && v.dopo && v.prima.qta !== v.dopo.qta ? ` · ${x.qta} contratti` : ""}` : manca;
  const gruppi: [string, string, TradeCambiato[]][] = [
    ["Trade chiusi cambiati", "Il passato del modello non è più quello di prima.", voci.filter((v) => !v.vecchio_difetto)],
    ["Chiusure provvisorie corrette", "Non sono cambiamenti: il vecchio calcolo (prima del 28/12) dava per chiusa una posizione notturna che era ancora aperta.",
     voci.filter((v) => v.vecchio_difetto)],
  ];
  return (
    <div className="space-y-2 rounded bg-bg p-2 text-[11px]">
      {gruppi.filter(([, , g]) => g.length > 0).map(([titolo, nota, g]) => (
        <section key={titolo} aria-label={titolo}>
          <h3 className="font-semibold">{titolo}</h3>
          <p className="mb-1 text-fg-muted">{nota}</p>
          <Tabella testa={["TRADE", "PRIMA", "DOPO", "VISTO IL"]}>
            {g.map((v) => (
              <tr key={`${v.giro_id}-${v.t_in}-${v.lato}`} className="align-top">
                <td className="whitespace-nowrap font-mono">{v.lato > 0 ? "long" : "short"} del {momento(v.t_in)}</td>
                <td className="font-mono">{lato(v, v.prima, "non c'era")}</td>
                <td className="font-mono">{lato(v, v.dopo, v.tipo === "riaperto" ? "ancora aperto" : "non c'è più")}</td>
                <td className="whitespace-nowrap">{quando(v.il)}</td>
              </tr>
            ))}
          </Tabella>
        </section>
      ))}
      <p className="text-fg-dim">Prezzi come li dava il calcolo di quel momento: a un rollover si spostano tutti, il confronto vero è sui punti.</p>
    </div>
  );
}

// dov'è l'LLR tra la soglia RETIRED (sinistra) e quella CANDIDATE (destra)
function BarraLlr({ llr, sotto, sopra }: { llr: number | null | undefined; sotto: number; sopra: number }) {
  if (llr == null) return <span className="text-fg-dim">—</span>;
  const p = Math.min(1, Math.max(0, (llr - sotto) / (sopra - sotto)));
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="relative h-1.5 w-16 rounded-full bg-border-strong">
        <span className="absolute -top-[3px] h-3 w-1 -translate-x-1/2 rounded-sm bg-fg" style={{ left: `${p * 100}%` }} />
      </span>
      {f(llr)}
    </span>
  );
}

function Riga({ g, al, soglie, aperto, apri }: { g: Genoma; al?: string | null; soglie: { sopra: number; sotto: number }; aperto: boolean; apri: () => void }) {
  const m = g.metriche;
  return (
    <tr className={cn("align-top", aperto && "bg-accent/5")}>
      <td>
        <button type="button" onClick={apri} aria-expanded={aperto}
                className={cn("text-left font-mono hover:text-accent hover:underline", aperto ? "text-accent" : "text-fg")}>{g.nome}</button>
        {g.pinned && <span className="ml-1.5 rounded bg-bg-elevated px-1 text-[10px] text-accent">PINNED</span>}
        <div className="text-[11px] text-fg-dim">#{g.id} · gen {g.generazione} · {g.origine} · dal {g.nato_il}{g.proposta ? " · proposto" : ""}</div>
      </td>
      <td className="font-mono">{g.mercato}{g.tf}</td>
      <td className="text-right font-mono">{m?.trade ?? 0}</td>
      <td className="text-right font-mono">{m?.vinti_pct == null ? "—" : `${f(m.vinti_pct, 0)}%`}</td>
      <td className="text-right font-mono">{f(m?.pf)}</td>
      <td className={cn("text-right font-mono", (m?.netto ?? 0) < 0 ? "text-red-400" : "")}>{usd(m?.netto)}</td>
      <td className="text-right font-mono">{usd(m?.max_dd ? -m.max_dd : null)}</td>
      <td className="whitespace-nowrap text-right font-mono"><BarraLlr llr={m?.llr} sotto={soglie.sotto} sopra={soglie.sopra} /></td>
      <td className="text-right font-mono" title={al ? `il ${al}` : undefined}>{usd(m?.oggi)}</td>
    </tr>
  );
}

function Dettaglio({ id, chiudi }: { id: string; chiudi: () => void }) {
  const qc = useQueryClient();
  const d = useQuery({ queryKey: ["lab-genoma", id], queryFn: () => lab.genoma(id) });
  const [nota, setNota] = useState("");
  const [slug, setSlug] = useState("");
  const fatto = () => { ["lab-paperlab", "lab-genoma"].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); setNota(""); };
  const azione = useMutation({ mutationFn: (t: "pin" | "unpin" | "ritiro" | "proponi") =>
    t === "proponi" ? lab.proponi(id, nota) : lab.segnoGenoma(id, t, nota), onSuccess: fatto });
  const proposta = d.data?.segni.filter((s) => s.tipo === "proposta").at(-1);
  const collega = useMutation({ mutationFn: () => lab.collega(proposta!.id, slug.trim()), onSuccess: () => { fatto(); setSlug(""); } });
  const g = d.data;
  const pinned = !!g && g.segni.filter((s) => s.tipo === "pin" || s.tipo === "unpin").at(-1)?.tipo === "pin";
  const ritirato = !!g?.segni.some((s) => s.tipo === "ritiro");
  return (
    <Pannello titolo={<span className="flex items-center gap-2"><span className="flex-1">GENOMA #{id} {g && <>· {g.nome}</>}</span>
      <button onClick={chiudi} aria-label="Chiudi" className="h-10 w-10 rounded border border-border-strong text-base text-fg-muted hover:text-fg">×</button></span>}>
      <Avvisi testi={[d.isError ? (d.error as Error).message : null, azione.isError ? (azione.error as Error).message : null,
                      collega.isError ? (collega.error as Error).message : null]} />
      {g && (
        <div className="space-y-3">
          <pre className="whitespace-pre-wrap rounded bg-bg p-3 font-mono text-[11px] text-fg-muted">{g.regole}</pre>
          <p className="text-[11px] text-fg-muted">in paper dal {g.nato_il}{g.al ? ` al ${g.al}` : ""} · {g.metriche?.trade ?? 0} trade · LLR {f(g.metriche?.llr)} · stato {g.stato}</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs text-fg-muted">nota
              <input value={nota} onChange={(e) => setNota(e.target.value)} className={input} />
            </label>
            <Bottone disabled={azione.isPending} onClick={() => azione.mutate(pinned ? "unpin" : "pin")}>{pinned ? "Unpin" : "Pin"}</Bottone>
            {!ritirato && <Bottone disabled={azione.isPending} onClick={() => azione.mutate("ritiro")}>Ritira</Bottone>}
            <Bottone primo disabled={azione.isPending || g.stato !== "CANDIDATE"} title={g.stato === "CANDIDATE" ? undefined : "si propone solo un CANDIDATE"}
                     onClick={() => azione.mutate("proponi")}>Proponi</Bottone>
          </div>
          {proposta && (
            <div className="rounded border border-border p-2 text-[11px] text-fg-muted">
              <p>Proposta #{proposta.id} del {quando(proposta.il)}: {String(proposta.dati.genomi_provati)} genomi provati (circa {String(proposta.dati.falsi_attesi)} CANDIDATE attesi per caso),
                paper dal {String(proposta.dati.paper_dal)} al {String(proposta.dati.paper_al)}. L'idea la crei tu (o /lab) con queste regole così come sono, e riparte da s1:
                il suo s1 si sovrappone ai giorni del paper. Collegandola, i genomi provati entrano nel k della sua famiglia.</p>
              <div className="mt-2 flex items-end gap-2">
                <label className="flex flex-col gap-1">slug dell'idea<input value={slug} onChange={(e) => setSlug(e.target.value)} className={cn(input, "w-64")} /></label>
                <Bottone disabled={!slug.trim() || collega.isPending} onClick={() => collega.mutate()}>Collega</Bottone>
              </div>
            </div>
          )}
          {g.trade.length > 0 && (
            <Tabella testa={["INGRESSO", "LATO", "PREZZO", "USCITA", "PREZZO", "PUNTI", "USCITA DA"]}>
              {g.trade.slice(-30).reverse().map((t, i) => (
                <tr key={i}>
                  <td className="font-mono">{t.t_in.replace("T", " ").slice(0, 16)}</td><td>{t.lato > 0 ? "long" : "short"}</td>
                  <td className="text-right font-mono">{f(t.p_in)}</td><td className="font-mono">{t.t_out.replace("T", " ").slice(0, 16)}</td>
                  <td className="text-right font-mono">{f(t.p_out)}</td><td className="text-right font-mono">{f(t.punti)}</td><td>{t.nome_out}</td>
                </tr>
              ))}
            </Tabella>
          )}
          {g.segni.length > 0 && <p className="text-[11px] text-fg-dim">{g.segni.map((s) => `${s.tipo} (${s.autore}, ${quando(s.il)}${s.nota ? `: ${s.nota}` : ""})`).join(" · ")}</p>}
        </div>
      )}
    </Pannello>
  );
}
