// Pezzi comuni delle viste GEX: pannello, riquadri numerici, avvisi, controlli.
import type { ReactNode, SelectHTMLAttributes, InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Pannello({ titolo, children, className }: { titolo?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded border border-border bg-bg-panel p-4", className)}>
      {titolo && <h3 className="mb-3 font-mono text-[11px] tracking-wide text-fg-muted">{titolo}</h3>}
      {children}
    </section>
  );
}

// voci: [valore, etichetta, largo?]; largo prende due colonne (testi lunghi come un titolo). I valori lunghi senza
// spazi (uno slug) vanno a capo dentro la loro colonna invece di finire sopra quella accanto.
export function Dati({ voci }: { voci: [ReactNode, ReactNode, boolean?][] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3 rounded border border-border bg-bg-panel p-4">
      {voci.map(([v, l, largo], i) => (
        <div key={i} className={largo ? "min-w-0 sm:col-span-2" : "min-w-0"}>
          <div className="font-mono text-lg text-fg [overflow-wrap:anywhere]">{v}</div>
          <div className="text-[11px] text-fg-muted">{l}</div>
        </div>
      ))}
    </div>
  );
}

export function Avvisi({ testi }: { testi: (string | null | undefined)[] }) {
  const t = testi.filter(Boolean) as string[];
  if (!t.length) return null;
  return (
    <div className="space-y-2">
      {t.map((x, i) => (
        <div key={i} className="rounded border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-200">{x}</div>
      ))}
    </div>
  );
}

export function Nota({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[11px] leading-relaxed text-fg-dim">{children}</p>;
}

export function Campo({ etichetta, children }: { etichetta: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[11px] text-fg-muted">
      {etichetta}
      {children}
    </label>
  );
}

const ctrl = "rounded border border-border bg-bg px-2 py-1 font-mono text-xs text-fg focus:border-accent focus:outline-none";

export function Scelta(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cn(ctrl, p.className)} />;
}

export function Numero(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="number" step="0.25" {...p} className={cn(ctrl, "w-24", p.className)} />;
}

export function Bottone({ primo, className, ...p }: { primo?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p}
      className={cn("rounded px-3 py-1 font-mono text-[11px] tracking-wide disabled:cursor-not-allowed disabled:opacity-30",
        primo ? "bg-accent text-bg hover:bg-accent-hover" : "border border-border-strong text-fg hover:bg-bg-elevated", className)} />
  );
}

export function Tabella({ testa, children }: { testa: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr>{testa.map((t, i) => <th key={i} className="border-b border-border px-2 py-1 text-left font-mono text-[10px] font-normal tracking-wide text-fg-dim">{t}</th>)}</tr>
        </thead>
        <tbody className="[&_td]:border-b [&_td]:border-border [&_td]:px-2 [&_td]:py-1">{children}</tbody>
      </table>
    </div>
  );
}

export const N = ({ children, className }: { children: ReactNode; className?: string }) => (
  <td className={cn("whitespace-nowrap text-right font-mono tabular-nums", className)}>{children}</td>
);
