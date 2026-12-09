// Il tab Live (02/12/2026): le versioni con il loro stato per il live (lab/ingressi.py, indipendente dalla prop),
// il builder del portafoglio e i conti live. Finché verifica_live è una bozza la prova d'ingresso live non si fa:
// si può solo escludere o riammettere.
import { useQuery } from "@tanstack/react-query";
import { lab, quando } from "@/lib/lab";
import { Bottone, Nota, Pannello } from "../gex/ui";
import { Versioni } from "./Prop";
import { Conti } from "./Conti";
import { Simulatore } from "./Simulatore";

export function LiveVista({ apri, impostazioni }: { apri: (slug: string) => void; impostazioni: () => void }) {
  const vl = useQuery({ queryKey: ["lab-imp", "verifica_live", undefined], queryFn: () => lab.impostazione("verifica_live") });
  return (
    <div className="space-y-6">
      <Versioni apri={apri} dest="live" />
      <Pannello titolo="PORTAFOGLIO">
        <Nota>Il builder del portafoglio live (quali versioni, con quanti contratti, su quale conto) arriva con la verifica
          live: quando verifica_live smette di essere una bozza, la prova d'ingresso si fa contro il portafoglio in vigore,
          come per la prop si fa contro il book.</Nota>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Bottone onClick={impostazioni}>LA BOZZA DI VERIFICA_LIVE (IMPOSTAZIONI)</Bottone>
          {vl.data && <span className="text-[11px] text-fg-dim">v{vl.data.versione} · {vl.data.autore} · {quando(vl.data.creata_il)} · {vl.data.nota}</span>}
        </div>
      </Pannello>
      <section className="space-y-3">
        <h2 className="font-mono text-xs tracking-wide text-fg-muted">CONTO PERSONALE <span className="text-fg-dim">· il rischio di rovina per size: libero, non decide niente, ma ogni simulazione si conta per il live</span></h2>
        <Simulatore modo="personale" />
      </section>
      <Conti dest="live" />
    </div>
  );
}
