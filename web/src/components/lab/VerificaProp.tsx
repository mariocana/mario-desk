// Via A e gate marginale nella pagina della strategia (17/12/2026), solo informativi: la via A come checklist con le
// soglie di verifica_prop accanto ai valori della strategia, e il bottone "Misura contro il book di…" che lancia il
// gate marginale contro il book in vigore di una prop che ne ha uno (se la strategia è già nel book, la misura è
// inversa: book senza di lei contro book con lei). Non blocca niente e non scrive stati; ogni misura è una riga e il
// contatore dice quante volte è stata fatta contro quella versione del book. Soglie e parametri: tutti dal Lab.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, type CriterioViaA, type MisuraBook, type MisureProp } from "@/lib/lab";
import { Avvisi, Bottone, Nota, Pannello, Scelta, Stato, Tabella } from "../gex/ui";

const f = (x: number | null | undefined, d = 1) => (x == null ? "—" : x.toLocaleString("it-IT", { maximumFractionDigits: d }));
const pp = (x: number | null | undefined) => (x == null ? "—" : `${x > 0 ? "+" : ""}${f(x)} pp`);
const usd = (x: number | null | undefined) => (x == null ? "—" : `${x < 0 ? "−" : ""}$${Math.abs(Math.round(x)).toLocaleString("it-IT")}`);
const spunta = (ok: boolean) => (ok ? <Stato tono="ok">✓</Stato> : <Stato tono="problema">✗</Stato>);

function Criteri({ titolo, criteri }: { titolo: string; criteri: CriterioViaA[] }) {
  return (
    <>
      {criteri.map((c, i) => (
        <tr key={titolo + c.id} className="border-b border-border/50">
          <td className="px-2 py-1 text-fg-muted">{i === 0 ? titolo : ""}</td>
          <td className="px-2 py-1 font-mono">{c.nome}</td>
          <td className="px-2 py-1 font-mono">{c.mostra}</td>
          <td className="px-2 py-1">{spunta(c.ok)}</td>
        </tr>
      ))}
    </>
  );
}

export function VerificaProp({ slug }: { slug: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["lab-verifica-book", slug], queryFn: () => lab.verificaBook(slug), retry: false });
  const [scelta, setScelta] = useState("");
  const [fatta, setFatta] = useState<MisuraBook | null>(null);
  const m = useMutation({
    mutationFn: (prop: string) => lab.misuraBook(slug, prop),
    onSuccess: (r) => { setFatta(r); qc.invalidateQueries({ queryKey: ["lab-verifica-book", slug] }); },
  });
  if (q.isError) return <Pannello titolo="VIA A E BOOK DELLA PROP"><Nota>{(q.error as Error).message}</Nota></Pannello>;
  const d = q.data;
  if (!d) return null;
  const a = d.via_a;
  const prop = scelta || d.book[0]?.prop || "";
  const riga = d.book.find((b) => b.prop === prop);
  const mostrata = fatta && fatta.prop === prop ? fatta : riga?.ultima && riga.ultima.prop === prop ? { ...riga.ultima, volte: riga.volte } : null;
  return (
    <Pannello titolo="VIA A E BOOK DELLA PROP · solo informativi, non decidono niente">
      <h4 className="mb-2 text-sm font-medium">Via A {a.via_a != null && (a.via_a ? <Stato tono="ok">passa da sola</Stato> : <Stato tono="problema">non passa da sola</Stato>)}</h4>
      {!a.disponibile ? (
        <Nota>Servono l'IS e l'OOS giudicati validi: manca {a.mancano.join(" e ")}.</Nota>
      ) : (
        <Tabella testa={["", "soglia (verifica_prop v" + a.verifica_versione + ")", "questa strategia", ""]}>
          <Criteri titolo="IS" criteri={a.is!.criteri} />
          <Criteri titolo="OOS" criteri={a.oos!.criteri} />
          <tr className="border-b border-border/50">
            <td className="px-2 py-1 text-fg-muted">trade peggiore</td>
            <td className="px-2 py-1 font-mono">IS, per micro (report / 10) ≤ ${f(a.trade_peggiore!.max, 0)}</td>
            <td className="px-2 py-1 font-mono">${f(a.trade_peggiore!.valore, 0)}</td>
            <td className="px-2 py-1">{spunta(a.trade_peggiore!.ok)}</td>
          </tr>
        </Tabella>
      )}
      <h4 className="mb-2 mt-5 text-sm font-medium">Gate marginale contro il book di una prop</h4>
      {d.book.length === 0 ? <Nota>Nessuna prop ha ancora un book: si crea in Simulatore → Prop.</Nota> : (
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-fg-muted">prop (solo quelle con un book)
            <Scelta value={prop} onChange={(e) => { setScelta(e.target.value); setFatta(null); m.reset(); }}>
              {d.book.map((b: MisureProp) => <option key={b.prop} value={b.prop}>{b.nome} · book v{b.book_versione}{b.nel_book ? " · c'è già" : ""}</option>)}
            </Scelta>
          </label>
          <Bottone primo disabled={!a.disponibile || m.isPending || !prop} onClick={() => m.mutate(prop)}>
            {m.isPending ? "Misuro…" : `Misura contro il book di ${riga?.nome ?? "…"}`}
          </Bottone>
          {riga && <span className="text-xs text-fg-muted">{riga.nel_book ? "è già nel book: la misura toglie lei (book senza vs book con). " : ""}misurata {riga.volte} {riga.volte === 1 ? "volta" : "volte"} contro il book v{riga.book_versione}{riga.volte_tutte_le_versioni > riga.volte ? ` (${riga.volte_tutte_le_versioni} contando le versioni prima)` : ""}</span>}
        </div>
      )}
      <Avvisi testi={[m.isError ? (m.error as Error).message : null]} />
      {m.isPending && <Nota>La simulazione può durare un minuto o due.</Nota>}
      {mostrata && <Misura r={mostrata} />}
    </Pannello>
  );
}

function Misura({ r }: { r: MisuraBook | (Omit<MisuraBook, "volte"> & { volte: number }) }) {
  const p = r.probabilita;
  return (
    <div className="mt-4 space-y-3 rounded border border-border p-3">
      <p className="text-xs text-fg-muted">
        {r.inversa ? "Misura inversa: book senza la strategia contro book con la strategia" : "Book in vigore senza la strategia contro book con la strategia"} · book v{r.book_versione} · {f(r.micro, 2)} micro ·
        {" "}{r.n_sim.toLocaleString("it-IT")} simulazioni · il {new Date(r.creata_il).toLocaleString("it-IT")} ·{" "}
        <span className="text-fg">misurata {r.volte} {r.volte === 1 ? "volta" : "volte"} contro questo book</span>
      </p>
      <Avvisi tono="attenzione" testi={r.avvisi} />
      {p && (
        <Tabella testa={["probabilità di passare", "iid", "contiguo"]}>
          <tr className="border-b border-border/50"><td className="px-2 py-1">{r.inversa ? "book senza la strategia" : "book"}</td><td className="px-2 py-1 font-mono">{f(p.senza.iid)}%</td><td className="px-2 py-1 font-mono">{f(p.senza.contiguo)}%</td></tr>
          <tr className="border-b border-border/50"><td className="px-2 py-1">{r.inversa ? "book con la strategia" : "book + strategia"}</td><td className="px-2 py-1 font-mono">{f(p.con.iid)}%</td><td className="px-2 py-1 font-mono">{f(p.con.contiguo)}%</td></tr>
          <tr><td className="px-2 py-1">differenza</td><td className="px-2 py-1 font-mono">{pp(r.delta_iid_pp)}</td><td className="px-2 py-1 font-mono">{pp(r.delta_contiguo_pp)}</td></tr>
        </Tabella>
      )}
      <Tabella testa={["voce", "esito"]}>
        {r.criteri.map((c) => (
          <tr key={c.nome} className="border-b border-border/50"><td className="px-2 py-1 font-mono">{c.nome}</td><td className="px-2 py-1">{spunta(c.ok)}</td></tr>
        ))}
      </Tabella>
      <p className="text-xs text-fg-muted">
        giornata peggiore del book con la strategia {usd(r.giornata_peggiore)}, DLL della prop {usd(r.dll == null ? null : -r.dll)} ·
        trade peggiore dell'IS ${f(r.trade_peggiore.valore, 0)} per micro (massimo ${f(r.trade_peggiore.max, 0)})
      </p>
      <p className="text-sm">Gate marginale: {r.esito === "passa" ? <Stato tono="ok">passa</Stato> : <Stato tono="problema">non passa</Stato>} <span className="text-xs text-fg-dim">(solo da leggere: non cambia il book né lo stato della strategia)</span></p>
    </div>
  );
}
