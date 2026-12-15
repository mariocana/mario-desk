// Live: SPX 0DTE ogni 5 minuti durante la sessione. Dati: GET /gex/api/live?d=
import { Contesto } from "./Contesto";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { gex, giorno, num, oraRoma, segno, type GexStato } from "@/lib/gex";
import { cn } from "@/lib/cn";
import { Confronto, Timeline } from "./grafici";
import { Avvisi, Campo, Dati, N, Nota, Pannello, Scelta, Tabella } from "./ui";

export function Live({ stato }: { stato?: GexStato }) {
  return (
    <div className="space-y-4">
      <LiveDati stato={stato} />
      <section id="contesto" aria-label="Contesto di sessione" className="scroll-mt-4 space-y-2">
        <h2 className="font-mono text-[11px] tracking-wide text-fg-dim">CONTESTO DI SESSIONE</h2>
        <Contesto />
      </section>
    </div>
  );
}

function LiveDati({ stato }: { stato?: GexStato }) {
  const [d, setD] = useState<string | undefined>();
  const [pausa, setPausa] = useState(false);
  const refresh = stato?.live.refresh_s ?? 60;
  const q = useQuery({ queryKey: ["gex-live", d], queryFn: () => gex.live(d), placeholderData: keepPreviousData,
    refetchInterval: (qq) => (!pausa && stato?.live.attivo && (qq.state.data?.oggi || !qq.state.data?.giorno) ? refresh * 1000 : false) });
  const v = q.data;
  if (q.isError) return <Avvisi testi={[`cboe-gex non risponde: ${(q.error as Error).message}`]} />;
  if (!v) return <div className="text-xs text-fg-muted">carico…</div>;
  const auto = !!stato?.live.attivo && (v.oggi || !v.giorno);
  const spiega = !stato?.live.acceso ? "Live spento (GEX_LIVE=0)." :
    `SPX 0DTE ogni 5 minuti dalle ${stato ? oraRoma(stato.live.inizio).slice(-5) : ""} alle ${stato ? oraRoma(stato.live.fine).slice(-5) : ""} a Roma, ` +
    "dati CBOE ritardati di 15 minuti. Serve a vedere come si spostano i livelli: quelli da mettere su Deepcharts restano gli scatti del mattino e delle 15:47.";
  const ult = v.righe[v.righe.length - 1];
  const diffRoma = ult ? (+ult.ora_roma.slice(0, 2) * 60 + +ult.ora_roma.slice(3)) - (+ult.ora_ny.slice(0, 2) * 60 + +ult.ora_ny.slice(3)) : 360;

  return (
    <div className="space-y-4">
      <Pannello>
        <div className="flex flex-wrap items-end gap-3">
          <Campo etichetta="Giorno">
            <Scelta value={v.giorno ?? ""} onChange={(e) => setD(e.target.value)}>
              {v.giorni.map((g) => <option key={g} value={g}>{giorno(g)}</option>)}
            </Scelta>
          </Campo>
          <span className="pb-1 text-[11px] text-fg-muted">
            {auto ? `aggiornamento automatico ogni ${refresh} s` : "aggiornamento automatico fermo (fuori orario o giorno passato)"}
          </span>
          {auto && (
            <label className="flex items-center gap-2 pb-1 text-[11px] text-fg-muted">
              <input type="checkbox" checked={pausa} onChange={(e) => setPausa(e.target.checked)} /> pausa
            </label>
          )}
          <a className="ml-auto pb-1 text-[11px] text-accent hover:underline" href="/gex/live.csv">CSV di tutti gli scatti live</a>
        </div>
        <Nota>{spiega}</Nota>
      </Pannello>
      {!ult ? (
        <Avvisi tono="info" testi={[stato?.live.acceso ? "Nessuno scatto live ancora: il primo arriva all'apertura di Wall Street." : null]} />
      ) : (
        <>
          <Dati voci={[
            [num(ult.spot), `ES stimato (SPX ${num(ult.spot_indice)} + offset ${segno(ult.offset, 2)})`],
            [ult.regime, "rispetto al flip"],
            [ult.flip === null ? "n.d." : num(ult.flip), "gamma flip"],
            [num(ult.gamma_max), "gamma massimo"],
            [ult.straddle ? `±${num(ult.straddle, 1)}` : "n.d.", "movimento atteso residuo (straddle ATM 0DTE)"],
            [ult.ora_roma, `ultimo dato CBOE a Roma, ${v.righe.length} scatti`],
          ]} />
          {v.novita.length > 0 && (
            <Pannello titolo="COSA È CAMBIATO">
              <ul className="list-disc space-y-1 pl-5 text-xs">{v.novita.map((n) => <li key={n}>{n}</li>)}</ul>
            </Pannello>
          )}
          <Pannello titolo="LA SESSIONE (ORA DI ROMA, PREZZI ES)">
            <div className="overflow-x-auto"><Timeline righe={v.righe} fascia={v.fascia} diffRoma={diffRoma} /></div>
            <Nota>Blu il prezzo, giallo il flip, verde il gamma massimo, viola la put più forte. I livelli sono a gradini: valgono fino allo scatto dopo.</Nota>
          </Pannello>
          <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
            <Pannello titolo={`PROFILO ADESSO (${ult.ora_roma}) E ALLE ${v.prima?.ora_roma ?? ""}`}>
              <div className="overflow-x-auto"><Confronto righe={v.confronto} prezzo={v.spot_confronto ?? ult.spot} /></div>
              <Nota>Barre piene: adesso. Contorno bianco: {v.minuti_prima} minuti prima.</Nota>
            </Pannello>
            <Pannello titolo="SCATTI DEL GIORNO">
              <Nota>In grigio gli scatti prima delle 10:00 a New York (16:00 a Roma): volume minimo, il flip salta. Non vanno letti come segnali.</Nota>
              <Tabella testa={["ROMA", "ES", "REGIME", "FLIP", "GAMMA MAX", "PUT MAX", "C1", "P1", "STRADDLE"]}>
                {[...v.righe].reverse().map((r) => (
                  <tr key={r.ts_utc} className={cn(r.instabile && "text-fg-dim")}>
                    <td>{r.ora_roma}</td><N>{num(r.spot)}</N><td className="whitespace-nowrap">{r.regime}</td>
                    <N>{num(r.flip)}</N><N>{num(r.gamma_max)}</N><N>{num(r.put_max)}</N><N>{num(r.c1)}</N><N>{num(r.p1)}</N>
                    <N>{num(r.straddle, 1)}</N>
                  </tr>
                ))}
              </Tabella>
            </Pannello>
          </div>
        </>
      )}
    </div>
  );
}
