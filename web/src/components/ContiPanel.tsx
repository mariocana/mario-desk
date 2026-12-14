// La scheda Conti: i conti prop e live (lab/conti.py), fuori dal Lab. Prop e Live sono due viste (#conti/prop,
// #conti/live); in testa la riga della sentinella, che guarda gli uni e gli altri.
import { useEffect, useState } from "react";
import { Viste } from "./gex/ui";
import { Conti, StatoSentinella } from "./lab/Conti";

type Dest = "prop" | "live";
const daHash = (): Dest => (window.location.hash.split("/")[1] === "live" ? "live" : "prop");

export function ContiPanel() {
  const [dest, setDestS] = useState<Dest>(daHash);
  useEffect(() => {
    const h = () => { if (window.location.hash.startsWith("#conti")) setDestS(daHash()); };
    addEventListener("hashchange", h);
    return () => removeEventListener("hashchange", h);
  }, []);
  const setDest = (d: Dest) => { setDestS(d); window.history.replaceState(null, "", `#conti/${d}`); };
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[1400px] space-y-4 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <h1 className="text-xl font-semibold">Conti</h1>
          <div className="ml-auto"><StatoSentinella /></div>
        </div>
        <Viste etichetta="Conti" voci={[{ key: "prop", label: "Prop" }, { key: "live", label: "Live" }]} attiva={dest} onScegli={setDest} />
        <Conti key={dest} dest={dest} />
      </div>
    </div>
  );
}
