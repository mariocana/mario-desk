// Il tab Paperlab (10/12/2026, fase 8 del piano del live): i genomi fatti di pezzi delle strategie con il Python nel
// motore, in paper solo sui giorni dopo la loro nascita (lab/paperlab.py). Non promuove niente: un CANDIDATE si
// propone, e l'idea che ne nasce riparte da s1 con i genomi provati nel k della famiglia.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, quando, type Genoma, type StatoGenoma } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Bottone, Nota, Pannello, Tabella } from "../gex/ui";

const COLORE: Record<StatoGenoma, string> = {
  SEED: "text-fg-muted", WATCH: "text-amber-300", CANDIDATE: "text-green-400", RETIRED: "text-fg-dim line-through",
};
const usd = (x: number | null | undefined) =>
  x == null ? "—" : `${x < 0 ? "−" : x > 0 ? "+" : ""}$${Math.abs(x).toLocaleString("it-IT", { maximumFractionDigits: 0 })}`;
const f = (x: number | null | undefined, d = 2) => (x == null ? "—" : x.toLocaleString("it-IT", { maximumFractionDigits: d }));
const input = "rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none";

export function Paperlab() {
  const qc = useQueryClient();
  const [ritirati, setRitirati] = useState(false);
  const [aperto, setAperto] = useState<string | null>(null);
  const d = useQuery({ queryKey: ["lab-paperlab", ritirati], queryFn: () => lab.paperlab(ritirati), refetchInterval: 60_000 });
  const evolvi = useMutation({ mutationFn: lab.evolvi, onSuccess: () => qc.invalidateQueries({ queryKey: ["lab-paperlab"] }) });
  const x = d.data;
  const ordine: StatoGenoma[] = ["CANDIDATE", "WATCH", "SEED", "RETIRED"];
  const genomi = [...(x?.genomi ?? [])].sort((a, b) =>
    (ordine.indexOf(a.stato) - ordine.indexOf(b.stato)) || ((b.metriche?.llr ?? 0) - (a.metriche?.llr ?? 0)));
  const vivi = genomi.filter((g) => g.stato !== "RETIRED" || g.pinned);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded border border-border bg-bg-panel p-3 font-mono text-[11px] text-fg-muted">
        <span className="text-fg">generazione {x?.generazione?.n ?? "—"}</span>
        {x?.generazione && <span>dati fino al {x.generazione.per_giorno} · {x.generazione.autore} · {quando(x.generazione.il)}</span>}
        <span>prossima: al prossimo giorno di dati</span>
        {x?.giri.map((g) => (
          <span key={g.mercato} className={g.esito === "ok" ? "" : "text-red-400"} title={g.errore ?? undefined}>
            {g.mercato} {g.esito === "ok" ? `fino al ${g.al}` : "errore"}
          </span>
        ))}
        <span>oggi <span className="text-fg">{usd(x?.oggi)}</span></span>
        <span>tutto <span className="text-fg">{usd(x?.netto)}</span> su {x?.trade ?? 0} trade</span>
        <span className="ml-auto flex items-center gap-2">
          <label className="flex items-center gap-1"><input type="checkbox" checked={ritirati} onChange={(e) => setRitirati(e.target.checked)} />ritirati</label>
          <Bottone primo disabled={evolvi.isPending} onClick={() => evolvi.mutate()}>{evolvi.isPending ? "…" : "EVOLVE"}</Bottone>
        </span>
      </div>
      <Avvisi testi={[d.isError ? (d.error as Error).message : null, evolvi.isError ? (evolvi.error as Error).message : null,
                      x?.thread?.errore ? `il thread del Paperlab: ${x.thread.errore}` : null]} />
      {x && (
        <Nota>{x.genomi_provati} genomi provati finora: con un test al {Math.round(x.soglie.alfa * 100)}% ci si aspettano circa {f(x.falsi_attesi, 1)} CANDIDATE
          per caso. Solo giorni dopo la nascita di ogni genoma, P&L per 1 micro con commissione e slippage. LLR: il test sequenziale
          di Wald (CANDIDATE sopra {f(x.soglie.sopra)}, RETIRED sotto {f(x.soglie.sotto)}, SEED sotto {x.soglie.trade_min} trade).
          Un CANDIDATE si propone: l'idea riparte da s1, e il suo s1 si sovrappone ai giorni del paper.</Nota>
      )}
      <div className="rounded border border-border bg-bg-panel p-2">
        <Tabella testa={["GENOMA", "MERCATO", "STATO", "TRADE", "WIN", "PF", "NETTO", "MAX DD", "LLR", "OGGI"]}>
          {genomi.map((g) => <Riga key={g.id} g={g} aperto={aperto === g.id} apri={() => setAperto(aperto === g.id ? null : g.id)} />)}
        </Tabella>
        {d.isSuccess && genomi.length === 0 && <p className="p-3 text-xs text-fg-dim">Nessun genoma: la generazione 0 nasce al primo giro del Lab.</p>}
        {d.isSuccess && vivi.length > 0 && vivi.every((g) => !g.metriche?.trade) &&
          <p className="p-3 text-xs text-fg-dim">Nessun trade ancora: i genomi sono in paper dal giorno dopo la loro nascita.</p>}
      </div>
      {aperto && <Dettaglio id={aperto} chiudi={() => setAperto(null)} />}
    </div>
  );
}

function Riga({ g, aperto, apri }: { g: Genoma; aperto: boolean; apri: () => void }) {
  const m = g.metriche;
  return (
    <tr className={cn("cursor-pointer align-top", aperto && "bg-bg-elevated")} onClick={apri}>
      <td>
        <div className="font-mono text-fg">{g.nome}</div>
        <div className="text-[11px] text-fg-dim">#{g.id} · gen {g.generazione} · {g.origine} · dal {g.nato_il}{g.proposta ? " · proposto" : ""}</div>
      </td>
      <td className="font-mono">{g.mercato}{g.tf}</td>
      <td><span className={cn("font-mono", COLORE[g.stato])}>{g.stato}</span>{g.pinned && <span className="ml-1 rounded bg-bg-elevated px-1 text-[10px] text-accent">PINNED</span>}</td>
      <td className="text-right font-mono">{m?.trade ?? 0}</td>
      <td className="text-right font-mono">{m?.vinti_pct == null ? "—" : `${f(m.vinti_pct, 0)}%`}</td>
      <td className="text-right font-mono">{f(m?.pf)}</td>
      <td className={cn("text-right font-mono", (m?.netto ?? 0) < 0 ? "text-red-400" : "")}>{usd(m?.netto)}</td>
      <td className="text-right font-mono">{usd(m?.max_dd ? -m.max_dd : null)}</td>
      <td className="text-right font-mono">{f(m?.llr)}</td>
      <td className="text-right font-mono">{usd(m?.oggi)}</td>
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
    <Pannello titolo={<span>GENOMA #{id} {g && <>· {g.nome}</>}<button onClick={chiudi} className="ml-3 text-fg-dim hover:text-fg">chiudi</button></span>}>
      <Avvisi testi={[d.isError ? (d.error as Error).message : null, azione.isError ? (azione.error as Error).message : null,
                      collega.isError ? (collega.error as Error).message : null]} />
      {g && (
        <div className="space-y-3">
          <pre className="whitespace-pre-wrap rounded bg-bg p-3 font-mono text-[11px] text-fg-muted">{g.regole}</pre>
          <p className="text-[11px] text-fg-muted">in paper dal {g.nato_il}{g.al ? ` al ${g.al}` : ""} · {g.metriche?.trade ?? 0} trade · LLR {f(g.metriche?.llr)} · stato {g.stato}</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-72 flex-1 flex-col gap-1 text-[11px] text-fg-muted">nota
              <input value={nota} onChange={(e) => setNota(e.target.value)} className={input} />
            </label>
            <Bottone disabled={azione.isPending} onClick={() => azione.mutate(pinned ? "unpin" : "pin")}>{pinned ? "UNPIN" : "PIN"}</Bottone>
            {!ritirato && <Bottone disabled={azione.isPending} onClick={() => azione.mutate("ritiro")}>RITIRA</Bottone>}
            <Bottone primo disabled={azione.isPending || g.stato !== "CANDIDATE"} title={g.stato === "CANDIDATE" ? undefined : "si propone solo un CANDIDATE"}
                     onClick={() => azione.mutate("proponi")}>PROPONI</Bottone>
          </div>
          {proposta && (
            <div className="rounded border border-border p-2 text-[11px] text-fg-muted">
              <p>Proposta #{proposta.id} del {quando(proposta.il)}: {String(proposta.dati.genomi_provati)} genomi provati (circa {String(proposta.dati.falsi_attesi)} CANDIDATE attesi per caso),
                paper dal {String(proposta.dati.paper_dal)} al {String(proposta.dati.paper_al)}. L'idea la crei tu (o /lab) con queste regole così come sono, e riparte da s1:
                il suo s1 si sovrappone ai giorni del paper. Collegandola, i genomi provati entrano nel k della sua famiglia.</p>
              <div className="mt-2 flex items-end gap-2">
                <label className="flex flex-col gap-1">slug dell'idea<input value={slug} onChange={(e) => setSlug(e.target.value)} className={cn(input, "w-64")} /></label>
                <Bottone disabled={!slug.trim() || collega.isPending} onClick={() => collega.mutate()}>COLLEGA</Bottone>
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
