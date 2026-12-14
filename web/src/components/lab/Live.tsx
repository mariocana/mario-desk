// Il tab Live (02/12/2026): le versioni con il loro stato per il live (lab/ingressi.py, indipendente dalla prop),
// il portafoglio live (fase 7, 09/12/2026) e i conti live. La prova d'ingresso live si fa contro il portafoglio in
// vigore quando verifica_live non è una bozza; finché lo è si può solo escludere o riammettere.
import { useQuery } from "@tanstack/react-query";
import { lab, quando } from "@/lib/lab";
import { Bottone, Nota, Pannello, Stato, Tabella } from "../gex/ui";
import { Riquadri, Riquadro, Versioni } from "./Prop";
import { Conti } from "./Conti";
import { Simulatore } from "./Simulatore";

export function LiveVista({ apri, impostazioni }: { apri: (slug: string) => void; impostazioni: () => void }) {
  const vl = useQuery({ queryKey: ["lab-imp", "verifica_live", undefined], queryFn: () => lab.impostazione("verifica_live") });
  const pf = useQuery({ queryKey: ["lab-imp", "portafoglio_live", undefined], queryFn: () => lab.portafoglio(), retry: false });
  const corpo = (vl.data?.corpo ?? {}) as { bozza?: boolean; scalini?: { frazioni?: number[] } };
  const bozza = corpo.bozza !== false;
  const frazioni = corpo.scalini?.frazioni ?? [];
  const d = useQuery({ queryKey: ["lab-dest", "live"], queryFn: () => lab.destinazione("live"), refetchInterval: 60_000 });
  const c = useQuery({ queryKey: ["lab-conti", "live"], queryFn: () => lab.conti("live") });
  const ver = (d.data?.versioni ?? []).reduce<Record<string, number>>((m, v) => ({ ...m, [v.stato]: (m[v.stato] ?? 0) + 1 }), {});
  const p = pf.data?.corpo;
  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="text-xl font-semibold">Live</h1>
          <p className="text-xs text-fg-muted">il portafoglio sul conto vero, le versioni che possono entrare, il conto personale e i conti live</p>
        </div>
        <Riquadri>
          <Riquadro id="live-portafoglio" titolo="Portafoglio" valore={pf.data ? `v${pf.data.versione}` : "—"}
            sotto={p ? `${p.strategie.length} versioni · conto ${p.conto.toLocaleString("it-IT")} $ · ${p.attivo_dal ? `attivo dal ${p.attivo_dal}` : "non ancora attivo"}` : "nessun portafoglio salvato"} />
          <Riquadro id="live-portafoglio" titolo="verifica_live" valore={vl.data ? `v${vl.data.versione}` : "—"}
            sotto={bozza ? "bozza: la prova d'ingresso live non si fa" : "in vigore: la prova d'ingresso si fa"} evidenza={!!vl.data && bozza} />
          <Riquadro id="live-versioni" titolo="Versioni per il live" valore={`${ver["pronta"] ?? 0} pronte`}
            sotto={`${ver["da provare"] ?? 0} da provare · ${ver["esclusa"] ?? 0} escluse`} />
          <Riquadro id="live-conti" titolo="Conti live" valore={c.data ? `${c.data.totali.aperti} aperti` : "—"}
            sotto={c.data ? `${c.data.totali.conti} in tutto` : ""} />
        </Riquadri>
      </header>
      <div id="live-versioni" className="scroll-mt-4"><Versioni apri={apri} dest="live" /></div>
      <div id="live-portafoglio" className="scroll-mt-4">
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
                    <td><button type="button" onClick={() => apri(x.slug)} className="font-mono text-accent hover:underline">{x.slug}</button></td>
                    <td className="text-right font-mono">{x.micro}</td>
                    <td className="text-right font-mono">{x.scalino ?? 1} di {frazioni.length || "—"}</td>
                    <td className="text-right font-mono">{Math.max(1, Math.round(x.micro * fr))} micro</td>
                    <td className="text-xs">{x.deroga ? <Stato tono="attenzione" className="whitespace-normal">deroga: {x.deroga}</Stato> : ""}</td>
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
      </div>
      <section className="space-y-3">
        <h2 className="font-mono text-xs tracking-wide text-fg-muted">CONTO PERSONALE <span className="text-fg-dim">· il rischio di rovina per size: libero, non decide niente, ma ogni simulazione si conta per il live</span></h2>
        <Simulatore modo="personale" />
      </section>
      <div id="live-conti" className="scroll-mt-4"><Conti dest="live" /></div>
    </div>
  );
}
