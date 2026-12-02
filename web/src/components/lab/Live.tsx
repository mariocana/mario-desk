// Il tab Live (02/12/2026): le versioni con il loro stato per il live (lab/ingressi.py, indipendente dalla prop),
// il builder del portafoglio e i conti live. Finché verifica_live è una bozza la prova d'ingresso live non si fa:
// si può solo escludere o riammettere.
import { useQuery } from "@tanstack/react-query";
import { lab, quando } from "@/lib/lab";
import { Bottone, Nota, Pannello } from "../gex/ui";
import { Versioni } from "./Prop";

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
      <Pannello titolo="CONTI">
        <Nota>Il tracking dei conti live (saldo, posizioni, drawdown, avvisi) arriva con il collegamento a MultiCharts sul
          VPS, lo stesso dei conti prop. Per ora nessun conto è aperto.</Nota>
      </Pannello>
    </div>
  );
}
