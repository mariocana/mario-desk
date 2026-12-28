// Livelli: uno scarico della catena SPX, profilo del gamma, livelli per Deepcharts e la struttura
// strangle + 2 vertical (Serafini). Dati: GET /gex/api/livelli.
import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { copiaTesto } from "@/lib/copia";
import { cn } from "@/lib/cn";
import { gex, giorno, num, oraRoma, pct, segno, type Livelli as DatiLivelli } from "@/lib/gex";
import { Payoff, Profilo } from "./grafici";
import { Avvisi, Bottone, Campo, Dati, N, Nota, Numero, Pannello, Scelta, Tabella } from "./ui";

const GAMBE = ["P3", "P2", "P1", "C1", "C2", "C3"];

export function Livelli({ scelta, setScelta }: { scelta: Record<string, string>; setScelta: (s: Record<string, string>) => void }) {
  const [bozza, setBozza] = useState<Record<string, string>>(scelta);
  useEffect(() => setBozza(scelta), [scelta]);      // es. dopo "Scatta ora", che sceglie lo scarico nuovo
  const q = useQuery({ queryKey: ["gex-livelli", scelta], queryFn: () => gex.livelli(scelta), placeholderData: keepPreviousData });
  const d = q.data;
  const an = d?.an;
  const applica = (extra: Record<string, string> = {}) => {
    const s = { ...bozza, ...extra };
    Object.keys(s).forEach((k) => { if (!s[k]) delete s[k]; });
    setBozza(s);
    setScelta(s);
  };

  if (q.isError) return <Avvisi testi={[`cboe-gex non risponde: ${(q.error as Error).message}`]} />;
  if (!d) return <div className="text-xs text-fg-muted">carico…</div>;

  return (
    <div className="space-y-4">
      <Pannello>
        <div className="flex flex-wrap items-end gap-3">
          <Campo etichetta="Scarico (ora di Roma)">
            <Scelta value={d.f ?? ""} onChange={(e) => applica({ f: e.target.value, scad: "" })}>
              {d.files.map((f) => <option key={f.nome} value={f.nome}>{f.etichetta}</option>)}
            </Scelta>
          </Campo>
          {an && (
            <Campo etichetta="Scadenza">
              <Scelta value={an.scadenza} onChange={(e) => applica({ scad: e.target.value })}>
                {an.scadenze.map((s) => <option key={s} value={s}>{giorno(s)}</option>)}
              </Scelta>
            </Campo>
          )}
          <Campo etichetta="Offset a mano">
            <Numero value={bozza.offset ?? ""} onChange={(e) => setBozza({ ...bozza, offset: e.target.value })}
                    onKeyDown={(e) => e.key === "Enter" && applica()} />
          </Campo>
          <label className="flex items-center gap-2 pb-1 text-xs text-fg-muted">
            <input type="checkbox" checked={bozza.alta === "1"} onChange={(e) => applica({ alta: e.target.checked ? "1" : "" })} />
            Alta volatilità ({d.distanze[1]} punti)
          </label>
          <Bottone primo onClick={() => applica()}>Aggiorna</Bottone>
          {q.isFetching && <span className="pb-1 text-[11px] text-fg-dim">aggiorno…</span>}
        </div>
      </Pannello>

      <Avvisi tono="attenzione" testi={d.avvisi} />
      {an && (
        <>
          <Dati voci={[
            [num(an.prezzo), an.vivo ? `${d.future} stimato (${d.indice} ${num(an.spot)})` : `ultima chiusura ${d.indice} ${num(an.spot)} + offset, non il prezzo attuale`],
            [an.regime, an.vivo ? `sullo spot ${d.indice}, ricontrolla sul future` : "sulla chiusura: confronta il flip con il future adesso"],
            [segno(an.offset), `offset ${d.future}-${d.indice}, ${an.nota_offset}`],
            [`${an.dist} punti`, "distanza dei break"],
            [giorno(an.scadenza), "scadenza"],
            [oraRoma(an.ts_roma), "dato CBOE a Roma, ritardo 15 min"],
          ]} />
          <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
            <Pannello titolo="PROFILO DEL GAMMA NETTO">
              <div className="overflow-x-auto"><Profilo righe={an.profilo} prezzo={an.prezzo} etichettaPrezzo={an.vivo ? "prezzo" : "chiusura"} /></div>
            </Pannello>
            <Pannello titolo={`LIVELLI PROPOSTI (${d.future})`}>
              <Tabella testa={["PREZZO", "LIVELLO"]}>
                {an.livelli.map((l) => <tr key={l.nome}><N>{num(l.prezzo)}</N><td>{l.nome}</td></tr>)}
              </Tabella>
              <Nota>C e P sono picchi scelti in automatico: la scelta finale resta tua.</Nota>
              {an.deepcharts && <CopiaDeepcharts riga={an.deepcharts} />}
            </Pannello>
          </div>
          <StrutturaPannello d={d} bozza={bozza} setBozza={setBozza} applica={applica} />
        </>
      )}
    </div>
  );
}

function CopiaDeepcharts({ riga }: { riga: string }) {
  const [esito, setEsito] = useState<boolean | null>(null);
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-xs text-fg-muted">Riga per Deepcharts</summary>
      <textarea readOnly rows={4} value={riga} className="mt-2 w-full rounded border border-border bg-bg p-2 font-mono text-[11px]" />
      <Bottone onClick={async () => {
        const ok = await copiaTesto(riga);
        setEsito(ok);
        if (ok) setTimeout(() => setEsito(null), 1500);
      }}>
        {esito ? "Copiato" : "Copia per Deepcharts"}
      </Bottone>
      <span role="status" className={cn("ml-2 text-[11px]", esito === false ? "text-red-400" : "sr-only")}>
        {esito !== null && (esito ? "Copiato" : "Copia non riuscita: seleziona il testo a mano")}
      </span>
    </details>
  );
}

function StrutturaPannello({ d, bozza, setBozza, applica }: {
  d: DatiLivelli;
  bozza: Record<string, string>; setBozza: (b: Record<string, string>) => void; applica: (e?: Record<string, string>) => void;
}) {
  const an = d.an!;
  const s = an.struttura;
  if (!s) return <Avvisi testi={[`Struttura non calcolabile: ${an.errore_struttura}`]} />;
  return (
    <Pannello titolo="STRUTTURA MONTATA: STRANGLE + 2 VERTICAL">
      <div className="overflow-x-auto"><Payoff s={s} prezzo={an.prezzo} /></div>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div>
          <Tabella testa={["GAMBA", "LATO", `STRIKE ${d.indice}`, d.future, "PREZZO", "IV"]}>
            {s.gambe.map((g) => (
              <tr key={g.nome}><td>{g.nome}</td><td>{g.lato} {g.tipo}</td><N>{g.strike}</N><N>{num(g.prezzo_future)}</N><N>{num(g.prezzo)}</N><N>{pct(g.iv, 1)}</N></tr>
            ))}
          </Tabella>
          {s.saltate.length > 0 && <Nota>{s.saltate.join("; ")}</Nota>}
        </div>
        <div>
          <Tabella testa={[`BREAK-EVEN ${d.future}`, "DISTANZA", ""]}>
            {s.pareggi.map((b) => <tr key={b.prezzo}><N>{num(b.prezzo)}</N><N>{segno(b.distanza, 1)}</N><td>da {b.da}</td></tr>)}
          </Tabella>
          <Nota>Serafini usa {s.distanze[0]} punti in bassa volatilità, {s.distanze[1]} in alta.</Nota>
        </div>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-fg-muted">Correggi le gambe (prezzi {d.future})</summary>
        <div className="mt-2 flex flex-wrap items-end gap-3">
          {GAMBE.map((n) => (
            <Campo key={n} etichetta={n}>
              <Numero value={bozza[n.toLowerCase()] ?? ""} onChange={(e) => setBozza({ ...bozza, [n.toLowerCase()]: e.target.value })} />
            </Campo>
          ))}
          <Bottone onClick={() => applica()}>Ricalcola</Bottone>
          <Bottone onClick={() => applica(Object.fromEntries(GAMBE.map((n) => [n.toLowerCase(), ""])))}>Azzera</Bottone>
        </div>
      </details>
    </Pannello>
  );
}
