// Spie nella barra in alto: lo stato dei servizi dietro Mario Desk, controllato ogni minuto.
//   GEX       feed CBOE di cboe-gex (problema in /gex/api/stato, lo stesso di /stato)
//   RACCOLTA  datalake raggiungibile e nessuna fonte con l'ultimo esito in errore (/api/raccolta)
//   BRIDGE    il bridge VPS-Mac su Railway: risponde, il VPS manda il diario, le barre arrivano a mercato aperto
//             (/lab/api/bridge), il datalake le prende e nessuno storico aspetta «sostituisci» (/api/raccolta)
// Verde = ok, rosso = problema (il testo è nel tooltip), grigio = servizio che non risponde.
// Con un problema aperto il titolo della scheda del browser comincia con ⚠.
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { gex } from "@/lib/gex";
import { lab } from "@/lib/lab";
import { cn } from "@/lib/cn";

type Esito = { stato: "ok" | "ko" | "giu" | "attesa"; testo: string };

function useSpie(): Record<"gex" | "raccolta" | "bridge", Esito> {
  const g = useQuery({ queryKey: ["spia-gex"], queryFn: gex.stato, refetchInterval: 60_000, retry: 1 });
  const r = useQuery({ queryKey: ["spia-raccolta"], queryFn: api.raccolta, refetchInterval: 60_000, retry: 1 });
  const b = useQuery({ queryKey: ["spia-bridge"], queryFn: lab.bridge, refetchInterval: 60_000, retry: 1 });
  const giu = (e: unknown) => ({ stato: "giu" as const, testo: `non risponde: ${(e as Error)?.message ?? ""}` });
  const gexE: Esito = g.isError ? giu(g.error) : !g.data ? { stato: "attesa", testo: "controllo…" }
    : g.data.problema ? { stato: "ko", testo: g.data.problema }
    : g.data.slot.some((s) => s.esito === "errore")
      ? { stato: "ko", testo: "uno scatto automatico di oggi è fallito" }
      : { stato: "ok", testo: "feed CBOE ok" };
  const rotti = r.data?.lavori.filter((l) => l.ultimo?.esito === "errore").map((l) => l.nome) ?? [];
  const raccoltaE: Esito = r.isError ? giu(r.error) : !r.data ? { stato: "attesa", testo: "controllo…" }
    : rotti.length ? { stato: "ko", testo: `ultimo giro in errore: ${rotti.join(", ")}` }
    : { stato: "ok", testo: "datalake ok, nessuna fonte in errore" };
  const dl = r.data?.bridge;
  const problemiBridge = [
    ...(b.data?.problemi ?? []),
    ...(dl?.errore ? [`il datalake non prende le barre: ${dl.errore}`] : []),
    ...(dl?.da_sostituire.length ? [`storico nuovo (${dl.da_sostituire.join(", ")}): lancia «sostituisci» in Raccolta`] : []),
  ];
  const bridgeE: Esito = b.isError ? giu(b.error) : !b.data ? { stato: "attesa", testo: "controllo…" }
    : !b.data.configurato ? { stato: "attesa", testo: "non configurato (LAB_BRIDGE_URL, LAB_BRIDGE_TOKEN)" }
    : problemiBridge.length ? { stato: "ko", testo: problemiBridge.join("\n") }
    : { stato: "ok", testo: `bridge ok: ultima riga dal VPS ${b.data.stato?.diario.ultima_arrivata ?? "-"}` };
  return { gex: gexE, raccolta: raccoltaE, bridge: bridgeE };
}

// la scheda che apre il clic sulla spia (di base quella con lo stesso nome)
const SCHEDA: Partial<Record<string, string>> = { bridge: "raccolta" };

const COLORE = { ok: "bg-green-500", ko: "bg-red-500 animate-pulse", giu: "bg-fg-dim", attesa: "bg-border-strong" };

export function Spie({ onApri }: { onApri: (tab: string) => void }) {
  const spie = useSpie();
  const problema = Object.values(spie).some((s) => s.stato === "ko" || s.stato === "giu");
  useEffect(() => {
    const base = "Mario Desk";
    document.title = problema ? `⚠ ${base}` : base;
  }, [problema]);
  return (
    <div className="ml-auto flex items-center gap-3">
      {(Object.entries(spie) as [keyof typeof spie, Esito][]).map(([k, s]) => (
        <button key={k} title={s.testo} onClick={() => onApri(SCHEDA[k] ?? k)}
                className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-fg-muted hover:text-fg">
          <span className={cn("h-2 w-2 rounded-full", COLORE[s.stato])} />
          {k.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
