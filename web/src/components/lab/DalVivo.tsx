// In avanti contro il backtest (fase 3 del piano del live, 09/12/2026; nel Paperlab dal 15/12/2026): il modello in
// avanti (il motore sui dati nuovi) contro i percorsi ricampionati dell'OOS della strategia, in dollari per 1 micro
// della prop. Lo stato è del Lab, con le soglie della prop scritte nel perimetro; decide Mario. Vale per ogni modello
// con un OOS: book (di ogni prop), panchina e idee. Il Prop non lo mostra più; i dettagli si aprono dalla riga del Paperlab.
import { useQuery } from "@tanstack/react-query";
import { Area, ComposedChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { lab, quando, type DettagliVivo, type StatoVivo } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Tabella, type ToniStato } from "../gex/ui";

export const TONO: Record<StatoVivo, ToniStato> = { rodaggio: "attesa", buona: "ok", avviso: "attenzione", critica: "problema" };
export const usd = (x: number | null | undefined) =>
  x == null ? "—" : `${x < 0 ? "−" : ""}$${Math.abs(x).toLocaleString("it-IT", { maximumFractionDigits: 0 })}`;
export const n1 = (x: number | null | undefined) => (x == null ? "—" : x.toLocaleString("it-IT", { maximumFractionDigits: 1 }));
export const colorePct = (p: number) => (p < 5 ? "text-red-400" : p < 25 ? "text-amber-300" : "text-fg");

// Il dettaglio di una riga aperta del Paperlab: lo prende dal Lab solo quando serve.
export function ConfrontoAperto({ modelloId }: { modelloId: number }) {
  const q = useQuery({ queryKey: ["lab-confronto", modelloId], queryFn: () => lab.confronto(modelloId), refetchInterval: 300_000 });
  return (
    <>
      <Avvisi testi={[q.isError ? (q.error as Error).message : null]} />
      {q.data && <Dettaglio x={q.data.dettagli} il={q.data.il} />}
    </>
  );
}

export function Dettaglio({ x, il }: { x: DettagliVivo; il?: string }) {
  if (x.errore) return null;
  const v = x.ventaglio;
  const dati = v ? v.giorni.map((g, i) => ({
    g, modello: v.modello[i], esterna: [v.p5[i], v.p95[i]], centrale: [v.p25[i], v.p75[i]], mediana: v.p50[i],
  })) : [];
  const asse = { stroke: "#52525b", fontSize: 10, tickLine: false };
  const r = x.riepilogo;
  const righe: [string, (q: typeof r.vivo) => string][] = [
    ["trade", (q) => String(q.trade)], ["% vinti", (q) => `${n1(q.vinti_pct)}%`], ["media per trade", (q) => usd(q.media)],
    ["profit factor", (q) => n1(q.pf)], ["drawdown peggiore", (q) => usd(q.dd_peggiore)],
  ];
  return (
    <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
      <div className="space-y-3 rounded border border-border bg-bg-panel p-3">
        <div className="font-mono text-xs text-fg-muted">
          {x.slug} · ventaglio giorno per giorno ({v?.giorni.length ?? 0} feriali, blocchi di {x.blocco_sessioni} sessioni)
          <span className="text-fg-dim"> · OOS {x.oos.nome_file} · costo del micro {usd(x.oos.costo_micro)} · {quando(il)}</span>
        </div>
        {v && (
          <div className="h-64">
            <ResponsiveContainer>
              <ComposedChart data={dati} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#1f1f23" />
                <XAxis dataKey="g" {...asse} minTickGap={40} />
                <YAxis {...asse} width={60} />
                <Tooltip contentStyle={{ background: "#111113", border: "1px solid #2a2a30", fontSize: 11 }}
                         formatter={(val: number | number[]) => Array.isArray(val) ? `${usd(val[0])} … ${usd(val[1])}` : usd(val)} />
                <Area dataKey="esterna" name="5°–95°" stroke="none" fill="#3f3f46" fillOpacity={0.35} isAnimationActive={false} />
                <Area dataKey="centrale" name="25°–75°" stroke="none" fill="#71717a" fillOpacity={0.35} isAnimationActive={false} />
                <Line dataKey="mediana" stroke="#a1a1aa" strokeDasharray="4 3" dot={false} isAnimationActive={false} />
                <Line dataKey="modello" stroke="#f59e0b" strokeWidth={1.8} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
        <Tabella testa={["ULTIMI N TRADE", "IN AVANTI", "5°", "MEDIANA", "95°", "PERCENTILE"]}>
          {x.finestre.map((f) => (
            <tr key={f.n}>
              <td className="font-mono">{f.n}</td>
              <td className="text-right font-mono">{usd(f.vivo)}</td>
              <td className="text-right font-mono text-fg-muted">{usd(f.p5)}</td>
              <td className="text-right font-mono text-fg-muted">{usd(f.mediana)}</td>
              <td className="text-right font-mono text-fg-muted">{usd(f.p95)}</td>
              <td className="text-right font-mono">
                <span className={colorePct(f.percentile)}>{n1(f.percentile)}°</span>
                <div className="ml-auto mt-1 h-1 w-24 rounded bg-bg-elevated">
                  <div className={cn("h-1 rounded", f.percentile < 5 ? "bg-red-400" : f.percentile < 25 ? "bg-amber-300" : "bg-green-400")} style={{ width: `${f.percentile}%` }} />
                </div>
              </td>
            </tr>
          ))}
        </Tabella>
        {!x.finestre.length && <p className="text-xs text-fg-dim">Meno di 10 trade in avanti: niente finestre ancora.</p>}
      </div>
      <div className="space-y-3 rounded border border-border bg-bg-panel p-3">
        <div className="font-mono text-xs text-fg-muted">IN AVANTI CONTRO IL BACKTEST</div>
        <Tabella testa={["", "IN AVANTI", "OOS"]}>
          {righe.map(([nome, f]) => (
            <tr key={nome}><td className="text-fg-muted">{nome}</td><td className="text-right font-mono">{x.trade || nome === "trade" ? f(r.vivo) : "—"}</td><td className="text-right font-mono text-fg-muted">{f(r.oos)}</td></tr>
          ))}
        </Tabella>
        <div className="font-mono text-xs text-fg-muted">DRAWDOWN</div>
        <div className="space-y-1 text-xs">
          {!x.trade ? <div className="text-fg-muted">in avanti: — (nessun trade)</div> : <div>attuale <span className="font-mono">{usd(x.drawdown.attuale)}</span> · massimo in avanti <span className="font-mono">{usd(x.drawdown.massimo)}</span></div>}
          {x.drawdown.percentile != null && <div className="text-fg-muted">sui percorsi di {x.trade} trade: {n1(x.drawdown.percentile)}° · 95° {usd(x.drawdown.p95)} · 99° {usd(x.drawdown.p99)}</div>}
          {x.drawdown.linea_avviso != null && <div className="text-fg-muted">linea d'avviso {usd(x.drawdown.linea_avviso)} · critica {usd(x.drawdown.linea_critica)}</div>}
        </div>
        {x.finestra && (
          <div className="text-xs text-fg-muted">ultimi {x.finestra.n}: avviso sotto {usd(x.finestra.soglia_avviso)} · critica sotto {usd(x.finestra.soglia_critica)}</div>
        )}
        {x.oos.avviso && <div className="text-[11px] text-amber-300">{x.oos.avviso}</div>}
      </div>
    </div>
  );
}
