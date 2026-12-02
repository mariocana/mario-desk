// Scheda Lab di Mario Desk: il registro di ricerca, la pipeline e il motore (backtest-engine/lab), dalla
// sua API dietro /lab/. Le viste stanno nell'hash: #lab, #lab/s/<slug>, #lab/book, #lab/simulatore, #lab/impostazioni[/<tipo>],
// #lab/integrita.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { lab } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi } from "../gex/ui";
import { Strategie } from "./Strategie";
import { StrategiaVista } from "./Strategia";
import { Impostazioni } from "./Impostazioni";
import { Integrita } from "./Integrita";
import { Simulatore } from "./Simulatore";
import { BookVista } from "./Book";

type Vista = { v: "strategie" } | { v: "strategia"; slug: string } | { v: "book" } | { v: "simulatore" } | { v: "impostazioni"; tipo?: string } | { v: "integrita" };

const daHash = (): Vista => {
  const p = window.location.hash.replace(/^#/, "").split("/");
  if (p[1] === "s" && p[2]) return { v: "strategia", slug: decodeURIComponent(p[2]) };
  if (p[1] === "impostazioni") return { v: "impostazioni", tipo: p[2] };
  if (p[1] === "book") return { v: "book" };
  if (p[1] === "simulatore") return { v: "simulatore" };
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

  const voci: [Vista["v"], string][] = [["strategie", "Strategie"], ["book", "Book"], ["simulatore", "Simulatore"], ["impostazioni", "Impostazioni"],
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
              ? <span className="text-green-400">● catene integre</span>
              : <button className="text-red-400" onClick={() => vai({ v: "integrita" })}>● catena rotta: vedi integrità</button>)}
          </span>
        </div>
        <Avvisi testi={[ver.isError ? `il Lab non risponde: ${(ver.error as Error).message}` : null]} />
        {vista.v === "strategie" && <Strategie apri={(slug) => vai({ v: "strategia", slug })} />}
        {vista.v === "strategia" && <StrategiaVista slug={vista.slug} apri={(slug) => vai({ v: "strategia", slug })}
                                                    indietro={() => vai({ v: "strategie" })} />}
        {vista.v === "simulatore" && <Simulatore />}
        {vista.v === "book" && <BookVista apri={(slug) => vai({ v: "strategia", slug })} simulatore={() => vai({ v: "simulatore" })}
                                          impostazioni={() => vai({ v: "impostazioni", tipo: "book" })} />}
        {vista.v === "impostazioni" && <Impostazioni key={vista.tipo ?? ""} iniziale={vista.tipo} />}
        {vista.v === "integrita" && <Integrita />}
      </div>
    </div>
  );
}
