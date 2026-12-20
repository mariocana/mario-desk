// L'equity di un conto nel tempo, dalle foto della sentinella (lab/sentinella.py serie): equity con gli aperti, il saldo
// chiuso se diverso e, per i conti con MLL, il limite. I buchi (sentinella ferma) restano vuoti.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { lab, type PeriodoEquity } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Nota } from "../gex/ui";

const PERIODI: [PeriodoEquity, string][] = [["giorno", "Giorno"], ["settimana", "Settimana"], ["tutto", "Tutto"]];
const usd = (x: number) => `${x < 0 ? "−" : ""}$${Math.abs(x).toLocaleString("it-IT", { maximumFractionDigits: 2 })}`;
const giornoMese = (iso: string) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
const asse = { stroke: "#52525b", fontSize: 10, tickLine: false };
type Riga = { t: number; equity: number | null; saldo: number | null; limite: number | null; isolato: boolean };

export function EquityConto({ id }: { id: string }) {
  const [periodo, setPeriodo] = useState<PeriodoEquity>("tutto");
  const q = useQuery({ queryKey: ["lab-conto-equity", id, periodo], queryFn: () => lab.equityConto(id, periodo), refetchInterval: 60_000 });
  const s = q.data;
  const dal = s?.dal ? `dal ${giornoMese(s.dal)}, prima foto della sentinella` : "";
  const titolo = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <h4 className="font-mono text-[13px] text-fg">Equity</h4>
      <div role="group" aria-label="Periodo" className="flex gap-1">
        {PERIODI.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setPeriodo(k)} aria-pressed={periodo === k}
            className={cn("min-h-8 rounded border px-2.5 text-xs", periodo === k ? "border-accent text-accent" : "border-border text-fg-muted hover:text-fg")}>{l}</button>
        ))}
      </div>
      {dal && <span className="text-xs text-fg-muted">{dal}</span>}
    </div>
  );
  if (!s) return <div className="space-y-2">{titolo}<Avvisi testi={[q.isError ? (q.error as Error).message : null]} /></div>;
  if (!s.foto_totali) return <div className="space-y-2"><h4 className="font-mono text-[13px] text-fg">Equity</h4><Nota>Nessuna foto della sentinella per questo conto: il grafico parte alla prima.</Nota></div>;
  if (!s.punti.length) return <div className="space-y-2">{titolo}<Nota>Nessuna foto in questo periodo{s.dal ? ` (la prima è del ${giornoMese(s.dal)})` : ""}.</Nota></div>;

  // un punto vuoto prima di ogni buco: la linea non unisce i due lati. Un punto con vuoti ai due lati si vede come pallino.
  const righe: Riga[] = [];
  s.punti.forEach((p) => {
    const t = new Date(p.ts).getTime();
    if (p.buco && righe.length) righe.push({ t: t - 1, equity: null, saldo: null, limite: null, isolato: false });
    righe.push({ t, equity: p.equity, saldo: Math.round((p.equity - p.aperto) * 100) / 100, limite: p.limite, isolato: false });
  });
  righe.forEach((r, i) => { r.isolato = r.equity != null && righe[i - 1]?.equity == null && righe[i + 1]?.equity == null; });
  const conSaldo = s.punti.some((p) => Math.abs(p.aperto) > 0.005);
  const conLimite = s.con_limite;
  const lungo = periodo !== "giorno" && (righe.at(-1)!.t - righe[0].t) > 36 * 3600_000;
  const tick = (t: number) => new Date(t).toLocaleString("it-IT", lungo
    ? { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit" } : { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
  const pallino = (c: string) => ((p: { cx?: number; cy?: number; payload?: Riga }) =>
    p.payload?.isolato && p.cx != null && p.cy != null ? <circle key={`${p.cx}-${p.cy}`} cx={p.cx} cy={p.cy} r={2} fill={c} /> : <g key={`${p.cx}-${p.cy}`} />);
  return (
    <div className="space-y-2">
      {titolo}
      <div className="h-56 sm:h-64">
        <ResponsiveContainer>
          <LineChart data={righe} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#1f1f23" />
            <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={tick} {...asse} minTickGap={48} />
            <YAxis {...asse} width={64} domain={[(m: number) => Math.floor(m - 1), (M: number) => Math.ceil(M + 1)]} tickFormatter={(v: number) => v.toLocaleString("it-IT")} />
            <Tooltip contentStyle={{ background: "#111113", border: "1px solid #2a2a30", fontSize: 11 }}
              labelFormatter={(t) => new Date(Number(t)).toLocaleString("it-IT", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "medium" })}
              formatter={(v, n) => [typeof v === "number" ? usd(v) : "—", String(n)]} />
            {conLimite && <Line dataKey="limite" name="Limite MLL" stroke="#f87171" strokeDasharray="4 3" strokeWidth={1.2} dot={false} isAnimationActive={false} connectNulls={false} />}
            {conSaldo && <Line dataKey="saldo" name="Saldo chiuso" stroke="#a1a1aa" strokeWidth={1.2} dot={pallino("#a1a1aa")} isAnimationActive={false} connectNulls={false} />}
            <Line dataKey="equity" name="Equity" stroke="#f59e0b" strokeWidth={1.6} dot={pallino("#f59e0b")} isAnimationActive={false} connectNulls={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-[11px] text-fg-muted">
        {s.foto.toLocaleString("it-IT")} foto{s.intervallo_s && s.punti.length < s.foto ? `, ridotte a ${s.punti.length} punti (massimi e minimi di ogni intervallo restano)` : ""}.
        {s.punti.some((p) => p.buco) ? " Le interruzioni della linea sono i momenti senza foto (sentinella ferma)." : ""}
        {conSaldo ? " Equity con le posizioni aperte; saldo chiuso = equity meno P&L aperto." : ""}
      </p>
    </div>
  );
}
