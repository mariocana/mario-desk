// Pezzi comuni delle viste GEX: pannello, riquadri numerici, avvisi, controlli.
import { Fragment, useEffect, useState, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes } from "react";
import { ChevronRight } from "lucide-react";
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

// Gli avvisi hanno tre toni, ognuno col suo segno oltre al colore: info (i), attenzione (■), errore (▲).
// Senza tono restano errori, come prima: i messaggi delle API che non rispondono.
export type Tono = "info" | "attenzione" | "errore";
const TONI: Record<Tono, { segno: string; riquadro: string; segnoColore: string }> = {
  info: { segno: "i", riquadro: "border-sky-900/70 bg-sky-950/30 text-fg", segnoColore: "text-sky-300" },
  attenzione: { segno: "■", riquadro: "border-amber-900/70 bg-amber-950/30 text-amber-100", segnoColore: "text-amber-400" },
  errore: { segno: "▲", riquadro: "border-red-900 bg-red-950/40 text-red-100", segnoColore: "text-red-400" },
};

export function Avvisi({ testi, tono = "errore" }: { testi: (string | null | undefined)[]; tono?: Tono }) {
  const t = testi.filter(Boolean) as string[];
  if (!t.length) return null;
  const s = TONI[tono];
  return (
    <div className="space-y-2" role={tono === "errore" ? "alert" : undefined}>
      {t.map((x, i) => (
        <div key={i} className={cn("flex gap-2.5 rounded border px-3 py-2 text-[13px] leading-snug", s.riquadro)}>
          <span aria-hidden className={cn("shrink-0 font-semibold", s.segnoColore)}>{s.segno}</span>
          <span className="min-w-0">{x}</span>
        </div>
      ))}
    </div>
  );
}

// Uno stato con la forma oltre al colore, uguale in ogni scheda: ● a posto, ■ da guardare, ▲ problema,
// ○ in attesa, — fuori (barrato). Il testo resta quello della scheda (ok, integra, rodaggio, CANDIDATE...).
export type ToniStato = "ok" | "attenzione" | "problema" | "attesa" | "fuori";
const STATI: Record<ToniStato, { segno: string; colore: string }> = {
  ok: { segno: "●", colore: "text-green-400" },
  attenzione: { segno: "■", colore: "text-amber-400" },
  problema: { segno: "▲", colore: "text-red-400" },
  attesa: { segno: "○", colore: "text-fg-muted" },
  fuori: { segno: "—", colore: "text-fg-dim line-through" },
};

export function Stato({ tono, children, className }: { tono: ToniStato; children: ReactNode; className?: string }) {
  const s = STATI[tono];
  return (
    <span className={cn("inline-flex items-baseline gap-1.5 whitespace-nowrap", s.colore, className)}>
      <span aria-hidden className="no-underline">{s.segno}</span>
      {children}
    </span>
  );
}

// Le viste dentro una scheda (GEX, Lab): sottolineate, per non somigliare alle schede in alto. gruppo mette
// un'etichetta prima della prima voce del gruppo; destra le manda in fondo, con children (una spia, un link).
export type Vista<K extends string> = { key: K; label: string; gruppo?: string; destra?: boolean };

export function Viste<K extends string>({ voci, attiva, onScegli, etichetta, children }: {
  voci: Vista<K>[]; attiva: K; onScegli: (k: K) => void; etichetta: string; children?: ReactNode;
}) {
  const voce = (v: Vista<K>) => (
    <button key={v.key} onClick={() => onScegli(v.key)} aria-current={attiva === v.key ? "page" : undefined}
      className={cn("-mb-px border-b-2 py-2.5 transition-colors",
        attiva === v.key ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg")}>
      {v.label}
    </button>
  );
  const sx = voci.filter((v) => !v.destra);
  const dx = voci.filter((v) => v.destra);
  return (
    <nav aria-label={etichetta} className="flex flex-wrap items-center gap-x-6 border-b border-border font-mono text-[13px]">
      {sx.map((v, i) => (
        <Fragment key={v.key}>
          {v.gruppo && v.gruppo !== sx[i - 1]?.gruppo && (
            <>
              {i > 0 && <span aria-hidden className="h-4 w-px bg-border-strong" />}
              <span className="-mr-3 text-[11px] tracking-wide text-fg-dim">{v.gruppo.toUpperCase()}</span>
            </>
          )}
          {voce(v)}
        </Fragment>
      ))}
      {(dx.length > 0 || children) && <div className="ml-auto flex items-center gap-6">{dx.map(voce)}{children}</div>}
    </nav>
  );
}

// Nelle tabelle dove il clic sulla riga apre qualcosa: il testo della prima cella diventa un bottone, così la riga
// si apre anche da tastiera (Tab, Invio). Il clic del bottone sale fino all'onClick della riga: niente doppioni.
export function ApriRiga({ children, aperta, className }: { children: ReactNode; aperta?: boolean; className?: string }) {
  return (
    <button type="button" aria-expanded={aperta}
      className={cn("text-left hover:text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent", className)}>
      {children}
    </button>
  );
}

// Il titolo di una sezione di pagina (Book, Dal vivo, Conti...): corto, senza spiegazioni in coda; le azioni a destra.
export function TitoloSezione({ children, azioni }: { children: ReactNode; azioni?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="text-base font-semibold text-fg">{children}</h2>
      {azioni && <div className="ml-auto flex flex-wrap items-center gap-2">{azioni}</div>}
    </div>
  );
}

// Una sezione che parte chiusa (Simulatore, Conti): il titolo con un riassunto accanto, un clic la apre.
// apriSezione(id) la apre da fuori (i riquadri del riepilogo, «Simula il book») e ci porta.
const EVENTO_APRI = "apri-sezione";
export function apriSezione(id: string) {
  window.dispatchEvent(new CustomEvent(EVENTO_APRI, { detail: id }));
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }));
}

export function Apribile({ id, titolo, riassunto, azioni, iniziale = false, children }: {
  id: string; titolo: string; riassunto?: ReactNode; azioni?: ReactNode; iniziale?: boolean; children: ReactNode;
}) {
  const [aperta, setAperta] = useState(iniziale);
  useEffect(() => {
    const h = (e: Event) => { if ((e as CustomEvent<string>).detail === id) setAperta(true); };
    window.addEventListener(EVENTO_APRI, h);
    return () => window.removeEventListener(EVENTO_APRI, h);
  }, [id]);
  return (
    <section id={id} className="scroll-mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" aria-expanded={aperta} onClick={() => setAperta(!aperta)}
          className="-mx-1 flex min-h-10 items-center gap-2 rounded px-1 text-left hover:text-accent">
          <ChevronRight aria-hidden className={cn("h-4 w-4 text-fg-muted transition-transform", aperta && "rotate-90")} />
          <h2 className="text-base font-semibold">{titolo}</h2>
          {riassunto && <span className="text-xs font-normal text-fg-muted">{riassunto}</span>}
        </button>
        {aperta && azioni && <div className="ml-auto flex flex-wrap items-center gap-2">{azioni}</div>}
      </div>
      {aperta && children}
    </section>
  );
}

// Le spiegazioni lunghe (come si leggono i numeri, da dove vengono): chiuse, si aprono a richiesta.
export function Spiegazione({ children }: { children: ReactNode }) {
  return (
    <details className="group mt-2 text-xs text-fg-muted">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 py-1 text-fg-dim hover:text-fg">
        <span aria-hidden className="transition-transform group-open:rotate-90">›</span>come si legge
      </summary>
      <div className="mt-1 max-w-3xl leading-relaxed">{children}</div>
    </details>
  );
}

export function Nota({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[11px] leading-relaxed text-fg-dim">{children}</p>;
}

export function Campo({ etichetta, children }: { etichetta: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-fg-muted">
      {etichetta}
      {children}
    </label>
  );
}

const ctrl = "h-10 rounded border border-border-strong bg-bg px-2 font-mono text-xs text-fg focus:border-accent focus:outline-none";

export function Scelta(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cn(ctrl, p.className)} />;
}

export function Numero(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="number" step="0.25" {...p} className={cn(ctrl, "w-24", p.className)} />;
}

export function Bottone({ primo, className, ...p }: { primo?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p}
      className={cn("inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded px-4 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-30",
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
