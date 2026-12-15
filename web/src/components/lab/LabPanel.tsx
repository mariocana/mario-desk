// Scheda Lab di Mario Desk: il registro di ricerca, la pipeline e il motore (backtest-engine/lab), dalla
// sua API dietro /lab/. Le viste stanno nell'hash: #lab, #lab/s/<slug>, #lab/prop e #lab/live (un tab solo, «Prop e Live»,
// con le due viste: book, dal vivo, versioni e simulatore della prop; portafoglio, versioni e conto personale del live;
// #lab/book e #lab/simulatore portano alla prop; i conti stanno nella scheda Conti),
// #lab/paperlab (il Paperlab, fase 8), #lab/impostazioni[/<tipo>], #lab/integrita.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { lab } from "@/lib/lab";
import { Avvisi, Stato, Viste, type Vista as VoceVista } from "../gex/ui";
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

  // impostazioni e integrità in fondo
  const voci: VoceVista<Vista["v"]>[] = [
    { key: "strategie", label: "Strategie" }, { key: "paperlab", label: "Paperlab" }, { key: "prop", label: "Prop e Live" },
    { key: "impostazioni", label: "Impostazioni", destra: true }, { key: "integrita", label: "Integrità", destra: true },
  ];
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[1280px] space-y-4 p-4">
        <Viste etichetta="Viste del Lab" voci={voci} attiva={vista.v === "strategia" ? "strategie" : vista.v === "live" ? "prop" : vista.v}
          onScegli={(k) => vai({ v: k } as Vista)}>
          <span className="text-xs">
            {ver.isSuccess && (ver.data.ok
              ? <Stato tono="ok">catene integre</Stato>
              : <button className="hover:underline" onClick={() => vai({ v: "integrita" })}><Stato tono="problema">catena rotta: vedi integrità</Stato></button>)}
          </span>
        </Viste>
        <Avvisi testi={[ver.isError ? `il Lab non risponde: ${(ver.error as Error).message}` : null]} />
        {vista.v === "strategie" && <Strategie apri={(slug) => vai({ v: "strategia", slug })} />}
        {vista.v === "strategia" && <StrategiaVista slug={vista.slug} apri={(slug) => vai({ v: "strategia", slug })}
                                                    indietro={() => vai({ v: "strategie" })} />}
        {(vista.v === "prop" || vista.v === "live") && (
          <Viste etichetta="Prop o Live" voci={[{ key: "prop", label: "Prop" }, { key: "live", label: "Live" }]}
            attiva={vista.v} onScegli={(k) => vai({ v: k })} />
        )}
        {vista.v === "prop" && <PropVista apri={(slug) => vai({ v: "strategia", slug })}
                                          impostazioni={() => vai({ v: "impostazioni", tipo: "book" })} />}
        {vista.v === "paperlab" && <Paperlab />}
        {vista.v === "live" && <LiveVista apri={(slug) => vai({ v: "strategia", slug })} />}
        {vista.v === "impostazioni" && <Impostazioni key={vista.tipo ?? ""} iniziale={vista.tipo} />}
        {vista.v === "integrita" && <Integrita />}
      </div>
    </div>
  );
}
