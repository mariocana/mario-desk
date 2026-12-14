// Il dal vivo contro il backtest (fase 3 del piano del live, 09/12/2026): per ogni strategia del book in vigore il
// modello in avanti (il motore sui dati nuovi, dal giorno d'ingresso nel book) contro i percorsi ricampionati del
// suo OOS, in dollari per 1 micro della prop. Lo stato è del Lab, con le soglie scritte nel perimetro; decide Mario.
// I conti (i trade veri) arrivano con la fase 2.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Area, ComposedChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { lab, quando, type DettagliVivo, type StatoVivo } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Nota, Tabella, Stato, type ToniStato } from "../gex/ui";

const TONO: Record<StatoVivo, ToniStato> = { rodaggio: "attesa", buona: "ok", avviso: "attenzione", critica: "problema" };
const usd = (x: number | null | undefined) =>
  x == null ? "—" : `${x < 0 ? "−" : ""}$${Math.abs(x).toLocaleString("it-IT", { maximumFractionDigits: 0 })}`;
const n1 = (x: number | null | undefined) => (x == null ? "—" : x.toLocaleString("it-IT", { maximumFractionDigits: 1 }));
const colorePct = (p: number) => (p < 5 ? "text-red-400" : p < 25 ? "text-amber-300" : "text-fg");

export function DalVivo() {
  const q = useQuery({ queryKey: ["lab-dal-vivo", "prop"], queryFn: () => lab.dalVivo("prop"), refetchInterval: 60_000 });
  const [aperta, setAperta] = useState<string | null>(null);
  const d = q.data;
  const s = d?.soglie;
  return (
    <section className="space-y-3">
      <h2 className="font-mono text-xs tracking-wide text-fg-muted">
        DAL VIVO CONTRO IL BACKTEST{" "}
        <span className="text-fg-dim">· il modello in avanti dall'ingresso nel book, contro l'OOS · $ per 1 micro con i costi della prop e lo slippage del perimetro</span>
      </h2>
      <Avvisi testi={[q.isError ? (q.error as Error).message : null]} />
      <Avvisi tono="attenzione" testi={[d && !s ? `Soglie non scritte nel perimetro v${d.perimetro_versione}: il Lab dà i numeri ma nessuno stato. Vanno in destinazioni.prop.stati, prima di partire.` : null]} />
      <div className="rounded border border-border bg-bg-panel p-2">
        <Tabella testa={["STRATEGIA", "STATO", "TRADE", "NETTO", `ULTIMI ${s?.finestra_trade ?? 20}`, "DRAWDOWN ORA", "VENTAGLIO", "UNA SANA STA IN"]}>
          {(d?.strategie ?? []).map((r) => {
            const x = r.dettagli;
            const w = x?.finestre.find((f) => f.n === (s?.finestra_trade ?? 20));
            return (
              <tr key={r.slug} className={cn("align-top", aperta === r.slug && "bg-accent/5")}>
                <td>
                  <button type="button" onClick={() => setAperta(aperta === r.slug ? null : r.slug)} aria-expanded={aperta === r.slug}
                          disabled={!r.dettagli} className={cn("text-left font-mono hover:text-accent hover:underline disabled:no-underline",
                            aperta === r.slug ? "text-accent" : "text-fg")}>{r.slug}</button>
                  <div className="text-[11px] text-fg-dim">dal {r.dal}{x?.al ? ` al ${x.al}` : ""}{x?.micro_nel_book ? ` · ${x.micro_nel_book} micro nel book` : ""}</div>
                </td>
                <td>
                  {r.stato ? <Stato tono={TONO[r.stato]} className="font-mono">{r.stato}</Stato> : <span className="text-fg-dim">{x?.errore ? "errore" : "senza soglie"}</span>}
                  {r.prima && r.prima !== r.stato && <div className="text-[11px] text-fg-dim">prima: {r.prima}</div>}
                  {x?.errore && <div className="max-w-56 text-[11px] text-red-400">{x.errore}</div>}
                </td>
                <td className="text-right font-mono">{x?.trade ?? "—"}</td>
                <td className="text-right font-mono">{usd(x?.riepilogo?.vivo.netto)}</td>
                <td className="text-right font-mono">
                  {w ? <><span>{usd(w.vivo)}</span> <span className={colorePct(w.percentile)}>{n1(w.percentile)}°</span></> : <span className="text-fg-dim">—</span>}
                </td>
                <td className="text-right font-mono">
                  {x ? <>{usd(x.drawdown.attuale)} {x.drawdown.percentile != null && <span className={colorePct(100 - x.drawdown.percentile)}>{n1(x.drawdown.percentile)}°</span>}</> : "—"}
                  {x?.drawdown.linea_avviso != null && <div className="text-[11px] text-fg-dim">linee {usd(x.drawdown.linea_avviso)} · {usd(x.drawdown.linea_critica)}</div>}
                </td>
                <td className="text-right font-mono">{x?.ventaglio ? `${n1(x.ventaglio.percentile)}°` : "—"}</td>
                <td className="text-right font-mono text-[11px]">
                  {x?.sana ? <span>avviso {n1(x.sana.avviso_pct)}% · critica {n1(x.sana.critica_pct)}%</span> : <span className="text-fg-dim">—</span>}
                </td>
              </tr>
            );
          })}
        </Tabella>
        {q.isSuccess && !d?.strategie.length && <p className="p-3 text-xs text-fg-dim">Nessuna strategia nel book con un modello in avanti.</p>}
        <Nota>
          <b className="font-medium text-fg-muted">Una sana sta in</b>: sui percorsi del backtest, la quota dei passi dopo il rodaggio che
          finirebbero in avviso e in critica con le soglie di oggi. Quanto spesso una strategia sana darebbe lo stesso stato.{" "}
          {s
            ? `Stato (perimetro v${d?.perimetro_versione}): rodaggio fino a ${s.rodaggio_trade} trade; avviso con gli ultimi ${s.finestra_trade} sotto il ${s.avviso_percentile}° o il drawdown oltre il ${s.drawdown_avviso_percentile}°; critica sotto l'${s.critico_percentile}° o oltre il ${s.drawdown_critico_percentile}°. `
            : ""}
          Percentili sui percorsi dell'OOS a blocchi di trade consecutivi (il ventaglio a blocchi di sessioni, su tutti i feriali). Il drawdown è quello attuale dall'ultimo massimo, contro il drawdown massimo dei percorsi lunghi quanto il dal vivo: quando recupera, rientra. Il Lab propone; togliere o rimettere una versione nel book lo decide Mario.
        </Nota>
      </div>
      {aperta && d?.strategie.find((r) => r.slug === aperta)?.dettagli && (
        <Dettaglio x={d.strategie.find((r) => r.slug === aperta)!.dettagli!} il={d.strategie.find((r) => r.slug === aperta)!.il} />
      )}
    </section>
  );
}

function Dettaglio({ x, il }: { x: DettagliVivo; il?: string }) {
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
        <Tabella testa={["ULTIMI N TRADE", "DAL VIVO", "5°", "MEDIANA", "95°", "PERCENTILE"]}>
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
        {!x.finestre.length && <p className="text-xs text-fg-dim">Meno di 10 trade dal vivo: niente finestre ancora.</p>}
      </div>
      <div className="space-y-3 rounded border border-border bg-bg-panel p-3">
        <div className="font-mono text-xs text-fg-muted">CONTRO IL BACKTEST</div>
        <Tabella testa={["", "DAL VIVO", "OOS"]}>
          {righe.map(([nome, f]) => (
            <tr key={nome}><td className="text-fg-muted">{nome}</td><td className="text-right font-mono">{f(r.vivo)}</td><td className="text-right font-mono text-fg-muted">{f(r.oos)}</td></tr>
          ))}
        </Tabella>
        <div className="font-mono text-xs text-fg-muted">DRAWDOWN</div>
        <div className="space-y-1 text-xs">
          <div>attuale <span className="font-mono">{usd(x.drawdown.attuale)}</span> · massimo dal vivo <span className="font-mono">{usd(x.drawdown.massimo)}</span></div>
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
