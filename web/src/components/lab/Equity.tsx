// La curva equity di un report: profitto cumulato trade per trade, e il drawdown dal massimo.
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Trade } from "@/lib/lab";

export function Equity({ trade }: { trade: Pick<Trade, "n" | "t_in" | "profitto">[] }) {
  let cum = 0, picco = 0;
  const dati = trade.map((t) => {
    cum += t.profitto;
    picco = Math.max(picco, cum);
    return { n: t.n, data: t.t_in.slice(0, 10), equity: Math.round(cum), dd: Math.round(cum - picco) };
  });
  const asse = { stroke: "#52525b", fontSize: 10, tickLine: false };
  const suggerimento = { contentStyle: { background: "#111113", border: "1px solid #2a2a30", fontSize: 11 } };
  return (
    <div className="space-y-1">
      <div className="h-56">
        <ResponsiveContainer>
          <LineChart data={dati} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#1f1f23" />
            <XAxis dataKey="data" {...asse} minTickGap={40} />
            <YAxis {...asse} width={60} />
            <Tooltip {...suggerimento} formatter={(v: number) => `$${v.toLocaleString("it-IT")}`} />
            <Line type="monotone" dataKey="equity" stroke="#f59e0b" dot={false} strokeWidth={1.5} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="h-20">
        <ResponsiveContainer>
          <AreaChart data={dati} margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
            <XAxis dataKey="data" hide />
            <YAxis {...asse} width={60} />
            <Tooltip {...suggerimento} formatter={(v: number) => `$${v.toLocaleString("it-IT")}`} />
            <Area type="monotone" dataKey="dd" stroke="#f87171" fill="#7f1d1d" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
