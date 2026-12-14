// Scheda GEX di Mario Desk: le viste di cboe-gex (livelli, live, replay, storico, contesto) disegnate
// qui dall'API JSON (cboe-gex/api.py). La sotto-scheda attiva sta nell'hash: #gex/live.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gex, oraRoma } from "@/lib/gex";
import { cn } from "@/lib/cn";
import { Contesto } from "./Contesto";
import { Live } from "./Live";
import { Livelli } from "./Livelli";
import { Replay } from "./Replay";
import { Storico } from "./Storico";
import { Avvisi, Bottone, Stato, type ToniStato } from "./ui";

const VISTE = [
  { key: "livelli", label: "Livelli" }, { key: "live", label: "Live" }, { key: "replay", label: "Replay" },
  { key: "storico", label: "Storico" }, { key: "contesto", label: "Contesto" },
] as const;
type Vista = (typeof VISTE)[number]["key"];
const daHash = (): Vista => {
  const v = window.location.hash.split("/")[1];
  return (VISTE.find((x) => x.key === v)?.key ?? "livelli") as Vista;
};

const TONO: Record<string, ToniStato> = { ok: "ok", errore: "problema", saltato: "problema" };

export function GexPanel() {
  const qc = useQueryClient();
  const [vista, setVistaS] = useState<Vista>(daHash);
  const [scelta, setScelta] = useState<Record<string, string>>({});
  const setVista = (v: Vista) => { setVistaS(v); window.history.replaceState(null, "", `#gex/${v}`); };
  useEffect(() => { const h = () => setVistaS(daHash()); addEventListener("hashchange", h); return () => removeEventListener("hashchange", h); }, []);

  const stato = useQuery({ queryKey: ["gex-stato"], queryFn: gex.stato, refetchInterval: 60_000 });
  const scatta = useMutation({
    mutationFn: gex.scatta,
    onSuccess: (r) => {
      setScelta({ f: r.file });
      setVista("livelli");
      qc.invalidateQueries({ queryKey: ["gex-stato"] });
      qc.invalidateQueries({ queryKey: ["gex-storico"] });
    },
  });
  const s = stato.data;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[1180px] space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-1">
          {VISTE.map((v) => (
            <button key={v.key} onClick={() => setVista(v.key)}
              className={cn("rounded px-3 py-1 font-mono text-[11px] tracking-wide",
                vista === v.key ? "bg-bg-elevated text-accent" : "text-fg-muted hover:text-fg")}>
              {v.label.toUpperCase()}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-3">
            {s && <span className="text-[11px] text-fg-dim">prossimo scatto automatico {oraRoma(s.prossimo)}</span>}
            {s && (
              <Bottone primo disabled={scatta.isPending} onClick={() => scatta.mutate()}>
                {scatta.isPending ? "SCATTO…" : "SCATTA ORA"}
              </Bottone>
            )}
          </div>
        </div>
        <Avvisi testi={[
          stato.isError ? `cboe-gex non risponde: ${(stato.error as Error).message}` : null,
          s?.problema ? `Problema con i dati CBOE. ${s.problema}` : null,
          scatta.isError ? (scatta.error as Error).message : null,
        ]} />
        <Avvisi tono="attenzione" testi={s?.avvisi ?? []} />
        {s && (
          <details className="rounded border border-border bg-bg-panel px-4 py-2">
            <summary className="cursor-pointer text-[11px] text-fg-muted">Scatti automatici di oggi</summary>
            <table className="mt-2 w-full text-xs">
              <tbody>
                {s.slot.map((x) => (
                  <tr key={x.ora_ny + x.indice} className="border-t border-border">
                    <td className="py-1 pr-3 font-mono text-fg-muted">{x.ora_ny} NY</td>
                    <td className="py-1 pr-3">{x.nome}</td>
                    <td className="py-1"><Stato tono={TONO[x.esito] ?? "attesa"}>{x.esito}</Stato>
                      {x.file && <span className="ml-2 font-mono text-fg-dim">{x.file}</span>}
                      {x.errore && <span className="ml-2 text-fg-dim">{x.errore} ({x.tentativi} tentativi)</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
        {vista === "livelli" && <Livelli scelta={scelta} setScelta={setScelta} />}
        {vista === "live" && <Live stato={s} />}
        {vista === "replay" && <Replay />}
        {vista === "storico" && <Storico />}
        {vista === "contesto" && <Contesto />}
      </div>
    </div>
  );
}
