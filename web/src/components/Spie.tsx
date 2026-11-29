// Spie nella barra in alto: lo stato dei servizi dietro Mario Desk, controllato ogni minuto.
//   GEX       feed CBOE di cboe-gex (problema in /gex/api/stato, lo stesso di /stato)
//   RACCOLTA  datalake raggiungibile e nessuna fonte con l'ultimo esito in errore (/api/raccolta)
// Verde = ok, rosso = problema (il testo è nel tooltip), grigio = servizio che non risponde.
// Con un problema aperto il titolo della scheda del browser comincia con ⚠.
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { gex } from "@/lib/gex";
import { cn } from "@/lib/cn";

type Esito = { stato: "ok" | "ko" | "giu" | "attesa"; testo: string };

function useSpie(): Record<"gex" | "raccolta", Esito> {
  const g = useQuery({ queryKey: ["spia-gex"], queryFn: gex.stato, refetchInterval: 60_000, retry: 1 });
  const r = useQuery({ queryKey: ["spia-raccolta"], queryFn: api.raccolta, refetchInterval: 60_000, retry: 1 });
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
  return { gex: gexE, raccolta: raccoltaE };
}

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
        <button key={k} title={s.testo} onClick={() => onApri(k)}
                className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-fg-muted hover:text-fg">
          <span className={cn("h-2 w-2 rounded-full", COLORE[s.stato])} />
          {k.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
