// Contesto di sessione (playbook Stucchi): volatilità, GEX, EM. Dati: GET /gex/api/contesto
import { useQuery } from "@tanstack/react-query";
import { gex, num, oraRoma, pct } from "@/lib/gex";
import { Avvisi, Nota, Pannello, Tabella } from "./ui";

const IT: Record<string, string> = { low: "bassa", high: "alta", up: "su", down: "giù", positive: "positivo", negative: "negativo" };
const it = (x: string | null) => (x === null ? "–" : IT[x] ?? x);

export function Contesto() {
  const q = useQuery({ queryKey: ["gex-contesto"], queryFn: gex.contesto, staleTime: 5 * 60_000 });
  if (q.isError) return <Avvisi testi={[`cboe-gex non risponde: ${(q.error as Error).message}`]} />;
  const c = q.data;
  if (!c) return <div className="text-xs text-fg-muted">carico…</div>;
  const s = c.es, r = c.regime, em = c.em_0dte, e0 = s.em_0dte;
  const righe: [string, string][] = [
    ["EM giornaliero (VIX)", `${num(s.em, 0)} pt (VIX ${num(s.iv, 1)}, ${pct(s.iv_pct)} dell'anno)`],
    ["Chiusura SPX", `${num(s.chiusura_spx)} (${s.data_chiusura ?? "–"})`],
    ["EM 0DTE (straddle SPX)", e0 === null || !em ? "–" : `${num(e0, 1)} pt (${num(em.em_pct * 100, 2)}%)`],
    ["Dall'open: ±1 / ±1,5 / ±2 EM 0DTE", e0 === null ? "–" : `±${num(e0, 0)} / ±${num(1.5 * e0, 0)} / ±${num(2 * e0, 0)}`],
  ];
  const st = c.stats_stucchi;
  return (
    <div className="space-y-4">
      <Avvisi tono="attenzione" testi={c.avvisi} />
      <Pannello titolo={`SESSIONE DEL ${c.sessione} · VOLATILITÀ ALLA CHIUSURA DEL ${c.chiusura_vol ?? "–"}`}>
        <Tabella testa={["", "ES"]}>
          {righe.map(([t, v]) => <tr key={t}><td className="text-fg-muted">{t}</td><td className="font-mono">{v}</td></tr>)}
        </Tabella>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-xs leading-relaxed">
          <li>
            <b>Volatilità</b> {it(r.vol_regime)} ({pct(r.iv_pct)} dell'anno), trend 20 giorni {it(r.trend20)} → quadrante{" "}
            <code className="text-accent">{r.quadrante ?? "–"}</code>. Term structure VIX9D/VIX {num(r.term_9d)}
            {(r.term_9d ?? 0) > 1 && <b> → stress a breve</b>}, VIX/VIX3M {num(r.term_3m)}.
          </li>
          <li>
            <b>GEX</b> {it(r.gex_regime)}, {pct(r.gex_pct)} dell'anno ({r.data_gex ?? "–"})
            {r.gex_basso ? <> → <b>GEX basso</b>: più probabile un trend day.</> : " → regime normale per i fade."}
          </li>
          {em && (
            <li>
              <b>EM 0DTE</b> dallo scatto delle {oraRoma(em.ts_utc + "Z").slice(-5)} di Roma ({em.pre_apertura ? "prima dell'" : "dopo l'"}apertura cash,{" "}
              {num(em.minuti_alla_chiusura, 0)} minuti alla chiusura). Statistica Stucchi, verificata su ES: ±1 EM toccato nel ~{num(st.tocca_1 * 100, 0)}% delle
              sessioni, oltre ±2 EM nel ~{num(st.oltre_2 * 100, 0)}%, chiusura entro ±2 EM nel ~{num(st.chiude_entro_2 * 100, 0)}%.
            </li>
          )}
          <li>Il GEX da solo <b>non</b> accende il setup C: serve l'accettazione fuori IB con CVD concorde (§5.1).</li>
        </ul>
        <Nota>Range Asia e Londra, gap e prev high/low/close non ci sono: venivano dalle barre MultiCharts. Scheda generata {oraRoma(c.generato)}.</Nota>
      </Pannello>
    </div>
  );
}
