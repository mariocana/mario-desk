// La vista Prop del tab «Simulatore»: dal 17/12/2026 due sezioni. «Book in vigore» con il selettore della prop (ogni prop di
// prop_eval può avere il suo book: lo vedi e lo modifichi, per le altre puoi crearne il primo) e il «Simulatore» libero.
// Niente più versioni con stati, prove d'ingresso ed esclusioni per la prop (restano per il live, in Versioni.tsx).
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { lab } from "@/lib/lab";
import { Apribile, apriSezione, TitoloSezione } from "../gex/ui";
import { BookVista } from "./Book";
import { Simulatore } from "./Simulatore";

const select = "rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none";

export function PropVista({ apri, impostazioni }: { apri: (slug: string) => void; impostazioni: () => void }) {
  const [scelta, setScelta] = useState<string | null>(null);
  const [sim, setSim] = useState<number | null>(null);
  const l = useQuery({ queryKey: ["lab-libri"], queryFn: lab.libri, retry: false });
  const prop = l.data?.prop ?? [];
  // di partenza la prima prop che ha un book (se nessuna, la prima dell'elenco)
  const attuale = scelta ?? prop.find((p) => p.book)?.prop ?? prop[0]?.prop ?? null;
  return (
    <div className="space-y-6">
      <section id="prop-book" className="scroll-mt-4 space-y-3">
        <TitoloSezione>Book in vigore</TitoloSezione>
        <label className="flex w-fit flex-col gap-1 text-[11px] text-fg-muted">prop
          <select aria-label="prop" value={attuale ?? ""} onChange={(e) => setScelta(e.target.value)} className={select}>
            {prop.map((p) => <option key={p.prop} value={p.prop}>{p.nome} · {p.book ? `book v${p.book.versione}, ${p.book.strategie} versioni` : "nessun book"}</option>)}
          </select>
        </label>
        {l.isError && <p className="text-xs text-red-400">{(l.error as Error).message}</p>}
        {attuale && (
          <BookVista key={attuale} prop={attuale} apri={apri} simulatore={(id) => { setSim(id); apriSezione("prop-simulatore"); }}
                     impostazioni={impostazioni} />
        )}
      </section>
      <Apribile id="prop-simulatore" titolo="Simulatore">
        <Simulatore aperta={sim} setAperta={setSim} propIniziale={attuale ?? undefined} />
      </Apribile>
    </div>
  );
}
