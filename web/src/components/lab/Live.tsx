// Il tab Live (02/12/2026): le versioni con il loro stato per il live (lab/ingressi.py, indipendente dalla prop),
// il portafoglio live (fase 7, 09/12/2026) e i conti live. La prova d'ingresso live si fa contro il portafoglio in
// vigore quando verifica_live non è una bozza; finché lo è si può solo escludere o riammettere.
import { useQuery } from "@tanstack/react-query";
import { lab, quando } from "@/lib/lab";
import { Bottone, Nota, Pannello, Tabella } from "../gex/ui";
import { Versioni } from "./Prop";
import { Conti } from "./Conti";
import { Simulatore } from "./Simulatore";

export function LiveVista({ apri, impostazioni }: { apri: (slug: string) => void; impostazioni: () => void }) {
  const vl = useQuery({ queryKey: ["lab-imp", "verifica_live", undefined], queryFn: () => lab.impostazione("verifica_live") });
  const pf = useQuery({ queryKey: ["lab-imp", "portafoglio_live", undefined], queryFn: () => lab.portafoglio(), retry: false });
  const corpo = (vl.data?.corpo ?? {}) as { bozza?: boolean; scalini?: { frazioni?: number[] } };
  const bozza = corpo.bozza !== false;
  const frazioni = corpo.scalini?.frazioni ?? [];
  return (
    <div className="space-y-6">
      <Versioni apri={apri} dest="live" />
      <Pannello titolo="PORTAFOGLIO">
        {pf.data ? (
          <>
            <p className="mb-2 text-[11px] text-fg-muted">v{pf.data.versione} · conto {pf.data.corpo.conto.toLocaleString("it-IT")} $ · deciso il {pf.data.corpo.deciso_il}
              {pf.data.corpo.attivo_dal ? ` · attivo dal ${pf.data.corpo.attivo_dal}` : " · non ancora attivo"} · {pf.data.autore} · {quando(pf.data.creata_il)}</p>
            <Tabella testa={["VERSIONE", "SIZE PIENA", "SCALINO", "IN USO", ""]}>
              {pf.data.corpo.strategie.map((x) => {
                const fr = frazioni[Math.min(x.scalino ?? 1, frazioni.length) - 1] ?? 1;
                return (
                  <tr key={x.slug}>
                    <td className="cursor-pointer font-mono text-accent" onClick={() => apri(x.slug)}>{x.slug}</td>
                    <td className="text-right font-mono">{x.micro}</td>
                    <td className="text-right font-mono">{x.scalino ?? 1} di {frazioni.length || "—"}</td>
                    <td className="text-right font-mono">{Math.max(1, Math.round(x.micro * fr))} micro</td>
                    <td className="text-[11px] text-amber-300">{x.deroga ? `deroga: ${x.deroga}` : ""}</td>
                  </tr>
                );
              })}
            </Tabella>
          </>
        ) : (
          <Nota>Nessun portafoglio live salvato. {bozza
            ? "Finché verifica_live è una bozza la prova d'ingresso live non si fa: si può solo escludere o riammettere."
            : "La prima versione entra con una prova d'ingresso live passata contro il portafoglio v0 (vuoto), oppure con una deroga scritta: dalla tabella qui sopra."}</Nota>
        )}
        <Nota>La size piena è quella decisa; in uso c'è la frazione dello scalino (verifica_live). Gli scalini salgono a mano, una versione nuova del portafoglio, dopo i trade per scalino: il forward si misura quando ci sono i conti (fase 2). Lo spegnimento viene dagli stati del dal vivo (fase 3).</Nota>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Bottone onClick={impostazioni}>verifica_live in Impostazioni</Bottone>
          {vl.data && <span className="text-[11px] text-fg-dim">v{vl.data.versione}{bozza ? " (bozza)" : ""} · {vl.data.autore} · {quando(vl.data.creata_il)} · {vl.data.nota}</span>}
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
