// Le impostazioni versionate del Lab: perimetro, la pipeline (costruzione), le verifiche prop e live, le regole delle prop. Una versione non si
// modifica: se ne salva un'altra, con una nota, sulla base di quella che si ha davanti.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, quando } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Bottone, Campo, Nota, Pannello, Scelta, Tabella, ApriRiga } from "../gex/ui";

const pre = "max-h-[520px] overflow-auto rounded border border-border bg-bg p-3 font-mono text-[11px] leading-relaxed scrollbar-thin";
const NOMI: Record<string, string> = {
  perimetro: "Perimetro della ricerca", pipeline: "Pipeline: la costruzione", verifica_prop: "Verifica prop",
  verifica_live: "Verifica live", prop_eval: "Prop: regole delle eval", prop_funded: "Prop: regole dei funded",
  pipeline_prop: "Pipeline prop (superata)", pipeline_live: "Pipeline live (superata)",
  book: "Book delle prop", portafoglio_live: "Portafoglio live", commissioni_base: "Commissioni di base",
};
const fmt = (x: unknown) => (x === "(assente)" ? <span className="text-fg-dim">assente</span> : JSON.stringify(x));

export function Impostazioni({ iniziale }: { iniziale?: string }) {
  const qc = useQueryClient();
  const el = useQuery({ queryKey: ["lab-imp"], queryFn: lab.impostazioni });
  const [tipo, setTipo] = useState(iniziale ?? "perimetro");
  const [v, setV] = useState<number | undefined>();
  const [scelta, setScelta] = useState<string | null>(null);        // il book ha una catena per prop: la prop
  const libri = el.data?.impostazioni.find((x) => x.tipo === "book")?.libri ?? {};
  const chiave = tipo === "book" ? (scelta && scelta in libri ? scelta : Object.keys(libri)[0]) : undefined;
  const pronta = tipo !== "book" || !!chiave;
  const cur = useQuery({ queryKey: ["lab-imp", tipo, v, chiave], queryFn: () => lab.impostazione(tipo, v, chiave), enabled: pronta });
  const storia = useQuery({ queryKey: ["lab-imp-storia", tipo, chiave], queryFn: () => lab.versioni(tipo, chiave), enabled: pronta });
  const diff = useQuery({ queryKey: ["lab-imp-diff", tipo, v, chiave], queryFn: () => lab.diff(tipo, undefined, v, chiave),
                          enabled: pronta && (cur.data?.versione ?? 1) > 1 });
  const [modifica, setModifica] = useState(false);
  const [testo, setTesto] = useState("");
  const [nota, setNota] = useState("");
  const ultima = tipo === "book" ? (chiave ? libri[chiave] ?? null : null)
    : el.data?.impostazioni.find((x) => x.tipo === tipo)?.versione ?? null;
  const superata = el.data?.impostazioni.find((x) => x.tipo === tipo)?.superata_da ?? null;
  useEffect(() => { setModifica(false); setV(undefined); }, [tipo, chiave]);
  const salva = useMutation({
    mutationFn: () => lab.salvaImpostazione(tipo, JSON.parse(testo), nota, ultima ?? 0),
    onSuccess: () => { setModifica(false); setNota(""); qc.invalidateQueries({ queryKey: ["lab-imp"] }); qc.invalidateQueries({ queryKey: ["lab-imp-storia", tipo] }); qc.invalidateQueries({ queryKey: ["lab-imp-diff", tipo] }); qc.invalidateQueries({ queryKey: ["lab-book"] }); qc.invalidateQueries({ queryKey: ["lab-libri"] }); },
  });
  let jsonErr: string | null = null;
  if (modifica) { try { JSON.parse(testo); } catch (e) { jsonErr = `JSON non valido: ${(e as Error).message}`; } }

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <Pannello titolo="TIPI">
        <div className="space-y-1">
          {([["in uso", false], ["superate", true]] as const).map(([gruppo, sup]) => {
            const tipi = (el.data?.impostazioni ?? []).filter((x) => !!x.superata_da === sup);
            return tipi.length > 0 && (
              <div key={gruppo} className="pb-2">
                <div className="px-2 pb-1 pt-2 font-mono text-[11px] tracking-wide text-fg-dim">{gruppo.toUpperCase()}</div>
                {tipi.map((x) => (
                  <button key={x.tipo} onClick={() => setTipo(x.tipo)} aria-current={x.tipo === tipo ? "true" : undefined}
                    className={cn("flex w-full items-baseline justify-between gap-2 rounded px-2 py-2 text-left text-[13px]",
                      x.tipo === tipo ? "bg-accent/10 text-accent" : "text-fg-muted hover:bg-bg-elevated hover:text-fg")}>
                    <span className={sup ? "line-through" : ""}>{NOMI[x.tipo] ?? x.tipo}</span>
                    <span className="font-mono text-[11px] text-fg-dim">{x.libri ? `${Object.keys(x.libri).length} prop` : x.versione ? `v${x.versione}` : "da seminare"}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        <Avvisi testi={[el.isError ? (el.error as Error).message : null]} />
      </Pannello>
      <div className="min-w-0 space-y-4">
        {tipo === "book" && (
          <Pannello titolo="BOOK DELLE PROP">
            {Object.keys(libri).length === 0 ? <Nota>Nessuna prop ha un book: il primo si crea da Simulatore → Prop.</Nota> : (
              <label className="flex w-fit flex-col gap-1 text-[11px] text-fg-muted">prop (una catena di versioni per prop)
                <Scelta value={chiave ?? ""} onChange={(e) => setScelta(e.target.value)}>
                  {Object.entries(libri).map(([k, n]) => <option key={k} value={k}>{k} · v{n}</option>)}
                </Scelta>
              </label>
            )}
          </Pannello>
        )}
        {cur.data && (
          <Pannello titolo={`${(NOMI[tipo] ?? tipo).toUpperCase()} · V${cur.data.versione}${cur.data.versione === ultima ? " (IN VIGORE)" : ""}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-fg-muted">
              <span>{cur.data.autore} · {quando(cur.data.creata_il)} · {cur.data.nota}</span>
              <Scelta className="ml-auto" value={v ?? ""} onChange={(e) => setV(e.target.value ? Number(e.target.value) : undefined)}>
                <option value="">ultima</option>
                {(storia.data?.versioni ?? []).map((x) => <option key={x.versione} value={x.versione}>v{x.versione} · {quando(x.creata_il)}</option>)}
              </Scelta>
              {!modifica && cur.data.versione === ultima && !superata && (
                <Bottone primo onClick={() => { setTesto(JSON.stringify(cur.data!.corpo, null, 2)); setModifica(true); }}>Modifica</Bottone>
              )}
            </div>
            {superata && <Nota>Superata dalla pipeline generale (30/11/2026): le soglie nuove stanno in {superata}. Resta per la storia: i report e i giudizi di prima puntano qui.</Nota>}
            {cur.data.origine && <Nota>origine: {cur.data.origine}</Nota>}
            {!modifica ? <pre className={pre}>{JSON.stringify(cur.data.corpo, null, 2)}</pre> : (
              <div className="space-y-2">
                <textarea value={testo} onChange={(e) => setTesto(e.target.value)} spellCheck={false}
                  className={cn(pre, "h-[460px] w-full resize-y focus:border-accent focus:outline-none")} />
                <div className="flex flex-wrap items-end gap-2">
                  <Campo etichetta="nota (obbligatoria: perché cambia)">
                    <input value={nota} onChange={(e) => setNota(e.target.value)} className="w-[28rem] rounded border border-border bg-bg px-2 py-1 text-xs focus:border-accent focus:outline-none" />
                  </Campo>
                  <Bottone primo disabled={!!jsonErr || !nota.trim() || salva.isPending} onClick={() => salva.mutate()}>
                    Salva la v{(ultima ?? 0) + 1}
                  </Bottone>
                  <Bottone onClick={() => setModifica(false)}>Annulla</Bottone>
                </div>
                <Avvisi testi={[jsonErr, salva.isError ? (salva.error as Error).message : null]} />
              </div>
            )}
          </Pannello>
        )}
        {diff.data && diff.data.cambi.length > 0 && (
          <Pannello titolo={`COSA CAMBIA DALLA V${diff.data.da} ALLA V${diff.data.a}`}>
            <Tabella testa={["VALORE", "PRIMA", "DOPO"]}>
              {diff.data.cambi.map((c) => (
                <tr key={c.percorso}><td className="font-mono">{c.percorso}</td><td className="font-mono text-fg-muted line-through">{fmt(c.prima)}</td><td className="font-mono font-semibold text-fg">{fmt(c.dopo)}</td></tr>
              ))}
            </Tabella>
          </Pannello>
        )}
        {storia.data && (
          <Pannello titolo="STORIA">
            <Tabella testa={["V", "QUANDO", "CHI", "NOTA"]}>
              {[...storia.data.versioni].reverse().map((x) => (
                <tr key={x.versione} onClick={() => setV(x.versione)} className="cursor-pointer hover:bg-bg-elevated">
                  <td className="font-mono"><ApriRiga>{x.versione}</ApriRiga></td><td className="whitespace-nowrap text-fg-muted">{quando(x.creata_il)}</td>
                  <td>{x.autore}</td><td className="text-fg-muted">{x.nota}</td>
                </tr>
              ))}
            </Tabella>
          </Pannello>
        )}
      </div>
    </div>
  );
}
