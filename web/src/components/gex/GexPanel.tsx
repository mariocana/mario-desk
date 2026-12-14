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
import { Avvisi, Bottone, Stato, Viste, type ToniStato } from "./ui";

const VISTE = [
  { key: "livelli", label: "Livelli" }, { key: "live", label: "Live" }, { key: "replay", label: "Replay" },
  { key: "storico", label: "Storico" }, { key: "contesto", label: "Contesto" },
] as const;
type Vista = (typeof VISTE)[number]["key"];
const daHash = (): Vista => {
  const v = window.location.hash.split("/")[1];
  return (VISTE.find((x) => x.key === v)?.key ?? "livelli") as Vista;
};

const TONO: Record<string, ToniStato> = { ok: "ok", errore: "problema", saltato: "problema", "in attesa": "attesa", weekend: "fuori" };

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
        <header className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold">GEX</h1>
            <p className="text-xs text-fg-muted">
              {s ? `prossimo scatto automatico ${oraRoma(s.prossimo)} · ` : ""}dati CBOE ritardati di 15 minuti
            </p>
          </div>
          {s && (
            <Bottone primo disabled={scatta.isPending} onClick={() => scatta.mutate()}>
              {scatta.isPending ? "SCATTO…" : "SCATTA ORA"}
            </Bottone>
          )}
        </header>
        {s && s.slot.length > 0 && (
          <ul aria-label="Scatti automatici di oggi" className="flex flex-wrap items-center gap-2 text-xs">
            <li className="mr-1 font-mono text-[11px] tracking-wide text-fg-dim">OGGI</li>
            {s.slot.map((x) => (
              <li key={x.ora_ny + x.indice} title={[x.file, x.errore && `${x.errore} (${x.tentativi} tentativi)`].filter(Boolean).join(" · ") || undefined}
                className={cn("rounded border px-2.5 py-1.5", TONO[x.esito] === "problema" ? "border-red-900 bg-red-950/30"
                  : TONO[x.esito] === "attesa" || TONO[x.esito] === "fuori" ? "border-dashed border-border-strong" : "border-border bg-bg-panel")}>
                <Stato tono={TONO[x.esito] ?? "attesa"}>
                  <span className="font-mono">{x.ora_ny} NY</span> · {x.nome}
                  {x.esito !== "ok" && <span className="text-fg-muted"> · {x.esito}{x.errore ? `, ${x.tentativi} tentativi` : ""}</span>}
                </Stato>
              </li>
            ))}
          </ul>
        )}
        <Viste etichetta="Viste del GEX" voci={[...VISTE]} attiva={vista} onScegli={setVista} />
        <Avvisi testi={[
          stato.isError ? `cboe-gex non risponde: ${(stato.error as Error).message}` : null,
          s?.problema ? `Problema con i dati CBOE. ${s.problema}` : null,
          scatta.isError ? (scatta.error as Error).message : null,
        ]} />
        <Avvisi tono="attenzione" testi={s?.avvisi ?? []} />
        {vista === "livelli" && <Livelli scelta={scelta} setScelta={setScelta} />}
        {vista === "live" && <Live stato={s} />}
        {vista === "replay" && <Replay />}
        {vista === "storico" && <Storico />}
        {vista === "contesto" && <Contesto />}
      </div>
    </div>
  );
}
