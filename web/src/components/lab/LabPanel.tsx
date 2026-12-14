// Scheda Lab di Mario Desk: il registro di ricerca, la pipeline e il motore (backtest-engine/lab), dalla
// sua API dietro /lab/. Le viste stanno nell'hash: #lab, #lab/s/<slug>, #lab/prop (book, versioni per la prop,
// simulatore, conti; #lab/book e #lab/simulatore ci portano), #lab/live (versioni per il live, portafoglio, conti),
// #lab/paperlab (il Paperlab, fase 8), #lab/impostazioni[/<tipo>], #lab/integrita.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { lab } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Stato } from "../gex/ui";
import { Strategie } from "./Strategie";
import { StrategiaVista } from "./Strategia";
import { Impostazioni } from "./Impostazioni";
import { Integrita } from "./Integrita";
import { PropVista } from "./Prop";
import { LiveVista } from "./Live";
import { Paperlab } from "./Paperlab";

type Vista = { v: "strategie" } | { v: "strategia"; slug: string } | { v: "prop" } | { v: "live" } | { v: "paperlab" } | { v: "impostazioni"; tipo?: string } | { v: "integrita" };

const daHash = (): Vista => {
  const p = window.location.hash.replace(/^#/, "").split("/");
  if (p[1] === "s" && p[2]) return { v: "strategia", slug: decodeURIComponent(p[2]) };
  if (p[1] === "impostazioni") return { v: "impostazioni", tipo: p[2] };
  if (p[1] === "prop" || p[1] === "book" || p[1] === "simulatore") return { v: "prop" };
  if (p[1] === "live") return { v: "live" };
  if (p[1] === "paperlab") return { v: "paperlab" };
  if (p[1] === "integrita") return { v: "integrita" };
  return { v: "strategie" };
};
const aHash = (x: Vista) =>
  x.v === "strategia" ? `#lab/s/${encodeURIComponent(x.slug)}` : x.v === "strategie" ? "#lab"
    : x.v === "impostazioni" && x.tipo ? `#lab/impostazioni/${x.tipo}` : `#lab/${x.v}`;

export function LabPanel() {
  const [vista, setVistaS] = useState<Vista>(daHash);
  const vai = (x: Vista) => { setVistaS(x); window.history.pushState(null, "", aHash(x)); };
  useEffect(() => {
    const h = () => setVistaS(daHash());
    addEventListener("hashchange", h);
    addEventListener("popstate", h);
    return () => { removeEventListener("hashchange", h); removeEventListener("popstate", h); };
  }, []);
  const ver = useQuery({ queryKey: ["lab-verifica"], queryFn: lab.verifica, refetchInterval: 300_000, retry: 1 });

  const voci: [Vista["v"], string][] = [["strategie", "Strategie"], ["prop", "Prop"], ["live", "Live"], ["paperlab", "Paperlab"], ["impostazioni", "Impostazioni"],
                                       ["integrita", "Integrità"]];
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[1280px] space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-1">
          {voci.map(([k, l]) => (
            <button key={k} onClick={() => vai({ v: k } as Vista)}
              className={cn("rounded px-3 py-1 font-mono text-[11px] tracking-wide",
                vista.v === k || (k === "strategie" && vista.v === "strategia") ? "bg-bg-elevated text-accent" : "text-fg-muted hover:text-fg")}>
              {l.toUpperCase()}
            </button>
          ))}
          <span className="ml-auto font-mono text-[11px]">
            {ver.isSuccess && (ver.data.ok
              ? <Stato tono="ok">catene integre</Stato>
              : <button className="hover:underline" onClick={() => vai({ v: "integrita" })}><Stato tono="problema">catena rotta: vedi integrità</Stato></button>)}
          </span>
        </div>
        <Avvisi testi={[ver.isError ? `il Lab non risponde: ${(ver.error as Error).message}` : null]} />
        {vista.v === "strategie" && <Strategie apri={(slug) => vai({ v: "strategia", slug })} />}
        {vista.v === "strategia" && <StrategiaVista slug={vista.slug} apri={(slug) => vai({ v: "strategia", slug })}
                                                    indietro={() => vai({ v: "strategie" })} />}
        {vista.v === "prop" && <PropVista apri={(slug) => vai({ v: "strategia", slug })}
                                          impostazioni={() => vai({ v: "impostazioni", tipo: "book" })} />}
        {vista.v === "paperlab" && <Paperlab />}
        {vista.v === "live" && <LiveVista apri={(slug) => vai({ v: "strategia", slug })}
                                          impostazioni={() => vai({ v: "impostazioni", tipo: "verifica_live" })} />}
        {vista.v === "impostazioni" && <Impostazioni key={vista.tipo ?? ""} iniziale={vista.tipo} />}
        {vista.v === "integrita" && <Integrita />}
      </div>
    </div>
  );
}
