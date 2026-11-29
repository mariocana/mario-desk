// I grafici della scheda GEX, in SVG: gli stessi di cboe-gex/app.py e struttura.py, disegnati qui
// dai numeri dell'API invece che dal server.
import type { RigaLive, Struttura } from "@/lib/gex";
import { COLORI as C, num } from "@/lib/gex";

const svgProps = (W: number, H: number, etichetta: string) => ({
  xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": etichetta,
  className: "block h-auto w-full min-w-[480px]", fontFamily: "Inter, Helvetica, Arial",
});

/** Gamma netto per strike, in prezzi del future; righe dall'alto (strike alto) in basso. */
export function Profilo({ righe, prezzo, etichettaPrezzo }: {
  righe: { prezzo: number; netto: number; tag: string[] }[]; prezzo: number; etichettaPrezzo: string;
}) {
  const riga = 16, sx = 66, W = 660, centro = sx + 240, meta = 230;
  const top = Math.max(...righe.map((r) => Math.abs(r.netto)), 1e-9);
  const H = riga * righe.length + 12;
  const alto = righe[0]?.prezzo, basso = righe[righe.length - 1]?.prezzo;
  let yPrezzo: number | null = null;
  if (righe.length > 1 && basso <= prezzo && prezzo <= alto)
    yPrezzo = 6 + ((alto - prezzo) / (alto - basso)) * riga * (righe.length - 1) + riga / 2;
  return (
    <svg {...svgProps(W, H, "Profilo del gamma netto per strike")}>
      <line x1={centro} x2={centro} y1={0} y2={H} stroke="#555" />
      {righe.map((r, i) => {
        const y = 6 + i * riga, lung = (Math.abs(r.netto) / top) * meta;
        return (
          <g key={r.prezzo}>
            <rect x={r.netto >= 0 ? centro : centro - lung} y={y + 2} width={lung} height={riga - 5} fill={r.netto >= 0 ? C.pos : C.neg} />
            <text x={sx - 8} y={y + 12} fill="#9aa3ad" fontSize={11} textAnchor="end">{r.prezzo.toFixed(2)}</text>
            {r.tag.length > 0 && <text x={centro + meta + 8} y={y + 12} fill={C.flip} fontSize={11}>{r.tag.join(" ")}</text>}
          </g>
        );
      })}
      {yPrezzo !== null && (
        <>
          <line x1={sx} x2={W} y1={yPrezzo} y2={yPrezzo} stroke={C.prezzo} strokeDasharray="5 4" />
          <text x={W - 4} y={yPrezzo - 4} fill={C.prezzo} fontSize={11} textAnchor="end">{etichettaPrezzo} {prezzo.toFixed(2)}</text>
        </>
      )}
    </svg>
  );
}

/** P&L della struttura a scadenza (blu) e adesso (viola), con gambe e pareggi. */
export function Payoff({ s, prezzo }: { s: Struttura; prezzo: number }) {
  const W = 1000, H = 520, M = 60;
  const xs = s.curva.map((p) => p[0]), ys = s.curva.flatMap((p) => [p[1], p[2]]);
  const x0 = xs[0], x1 = xs[xs.length - 1];
  let ymin = Math.min(...ys), ymax = Math.max(...ys);
  const pad = (ymax - ymin) * 0.08 || 1;
  ymin -= pad; ymax += pad;
  const X = (v: number) => M + ((v - x0) / (x1 - x0)) * (W - 2 * M);
  const Y = (v: number) => H - M - ((v - ymin) / (ymax - ymin)) * (H - 2 * M);
  const linea = (j: 1 | 2) => s.curva.map((p) => `${X(p[0]).toFixed(1)},${Y(p[j]).toFixed(1)}`).join(" ");
  const tacca = x1 - x0 < 400 ? 10 : 50;
  const tacche: number[] = [];
  for (let v = Math.ceil(x0 / tacca) * tacca; v <= x1; v += tacca) tacche.push(v);
  return (
    <svg {...svgProps(W, H, "Profitto e perdita della struttura")}>
      <line x1={M} x2={W - M} y1={Y(0)} y2={Y(0)} stroke="#666" />
      {s.gambe.map((g, i) => {
        const col = g.q < 0 ? "#e05555" : C.pos, xx = X(g.prezzo_future);
        return (
          <g key={g.nome}>
            <line x1={xx} x2={xx} y1={M} y2={H - M} stroke={col} strokeDasharray="4 4" />
            <text x={xx + 3} y={M + 12 + (i % 2) * 15} fill={col} fontSize={12}>{g.nome} {g.prezzo_future}</text>
          </g>
        );
      })}
      {s.pareggi.map((b) => (
        <g key={b.prezzo}>
          <line x1={X(b.prezzo)} x2={X(b.prezzo)} y1={M} y2={H - M} stroke={C.flip} />
          <text x={X(b.prezzo) + 3} y={H - M - 6} fill={C.flip} fontSize={12}>{b.prezzo.toFixed(1)}</text>
        </g>
      ))}
      {([[s.gamma_max, "gamma max"], [prezzo, "prezzo"]] as [number, string][]).filter(([v]) => v >= x0 && v <= x1).map(([v, n]) => (
        <text key={n} x={X(v)} y={H - M + 34} fill="#9ab" fontSize={12} textAnchor="middle">{n} {v.toFixed(2)}</text>
      ))}
      <polyline points={linea(1)} fill="none" stroke={C.prezzo} strokeWidth={2} />
      <polyline points={linea(2)} fill="none" stroke="#c678dd" strokeWidth={2} />
      <text x={W - M - 230} y={28} fill={C.prezzo} fontSize={13}>a scadenza</text>
      <text x={W - M - 130} y={28} fill="#c678dd" fontSize={13}>adesso</text>
      {tacche.map((v) => <text key={v} x={X(v)} y={H - M + 16} fill="#888" fontSize={11} textAnchor="middle">{v}</text>)}
      {[ymin, 0, ymax].map((v) => <text key={v} x={M - 6} y={Y(v) + 4} fill="#888" fontSize={11} textAnchor="end">{v.toFixed(0)}</text>)}
    </svg>
  );
}

const SERIE: [keyof RigaLive, string, string][] = [
  ["spot", "prezzo", C.prezzo], ["flip", "flip", C.flip], ["gamma_max", "gamma max", C.pos], ["put_max", "put più forte", C.neg],
];
const minuti = (hhmm: string) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5);

/** La sessione: prezzo, flip, gamma massimo e put più forte; fascia = movimento atteso del primo scatto stabile. */
export function Timeline({ righe, fascia, diffRoma }: {
  righe: RigaLive[]; fascia: { basso: number; alto: number; straddle: number } | null; diffRoma: number;
}) {
  const W = 900, H = 380, sx = 58, dx = 150, su = 12, giu = 30;
  const A = 9 * 60 + 30, B = 16 * 60;
  const X = (m: number) => sx + Math.max(0, Math.min(1, (m - A) / (B - A))) * (W - sx - dx);
  const tutti = righe.flatMap((r) => SERIE.map(([c]) => r[c] as number | null)).filter((v): v is number => v !== null);
  if (fascia) tutti.push(fascia.basso, fascia.alto);
  let lo = Math.min(...tutti), hi = Math.max(...tutti);
  const pad = Math.max((hi - lo) * 0.05, 2);
  lo -= pad; hi += pad;
  const Y = (v: number) => su + ((hi - v) / (hi - lo)) * (H - su - giu);
  const passo = [1, 2, 5, 10, 25, 50, 100, 250].find((p) => (hi - lo) / p <= 8) ?? 500;
  const righeY: number[] = [];
  for (let v = (Math.floor(lo / passo) + 1) * passo; v < hi; v += passo) righeY.push(v);
  const fmt = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const etichette: { y: number; testo: string; col: string }[] = [];
  const linee = SERIE.map(([campo, nome, col]) => {
    let punti = righe.filter((r) => r[campo] !== null).map((r) => [X(minuti(r.ora_ny)), Y(r[campo] as number)] as [number, number]);
    if (!punti.length) return null;
    if (campo !== "spot") {      // un livello vale fino allo scatto dopo: gradini
      const g: [number, number][] = [];
      punti.forEach((p, i) => { g.push(p, [(punti[i + 1] ?? p)[0], p[1]]); });
      punti = g;
    }
    const ult = righe[righe.length - 1][campo] as number | null;
    etichette.push({ y: punti[punti.length - 1][1], testo: `${nome} ${num(ult ?? 0)}`, col });
    return (
      <g key={campo}>
        <polyline fill="none" stroke={col} strokeWidth={campo === "spot" ? 2.2 : 1.6} points={punti.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")} />
        {punti.length === 1 && <circle cx={punti[0][0]} cy={punti[0][1]} r={3} fill={col} />}
      </g>
    );
  });
  etichette.sort((a, b) => a.y - b.y).forEach((e, i, arr) => { if (i) e.y = Math.max(e.y, arr[i - 1].y + 14); });
  const xEt = X(minuti(righe[righe.length - 1].ora_ny)) + 8;
  return (
    <svg {...svgProps(W, H, "Prezzo, flip e gamma massimo durante la sessione")}>
      {righeY.map((v) => (
        <g key={v}>
          <line x1={sx} x2={W - dx} y1={Y(v)} y2={Y(v)} stroke={C.griglia} />
          <text x={sx - 6} y={Y(v) + 4} fill="#9aa3ad" fontSize={11} textAnchor="end">{v}</text>
        </g>
      ))}
      {[10, 11, 12, 13, 14, 15, 16].map((h) => (
        <g key={h}>
          <line x1={X(h * 60)} x2={X(h * 60)} y1={su} y2={H - giu} stroke={C.griglia} />
          <text x={X(h * 60)} y={H - 12} fill="#9aa3ad" fontSize={11} textAnchor="middle">{fmt(h * 60 + diffRoma)}</text>
        </g>
      ))}
      <rect x={sx} width={X(600) - sx} y={su} height={H - su - giu} fill="#9aa3ad" fillOpacity={0.16} />
      <text x={(sx + X(600)) / 2} y={su + 12} fill="#9aa3ad" fontSize={10} textAnchor="middle">dati instabili</text>
      {fascia && <rect x={sx} width={W - dx - sx} y={Y(fascia.alto)} height={Y(fascia.basso) - Y(fascia.alto)} fill="#fff" fillOpacity={0.05} stroke="#9aa3ad" strokeDasharray="3 4" />}
      {linee}
      {etichette.map((e) => <text key={e.testo} x={xEt} y={e.y + 4} fill={e.col} fontSize={12}>{e.testo}</text>)}
      {fascia && <text x={sx + 4} y={Y(fascia.alto) - 4} fill="#9aa3ad" fontSize={11}>movimento atteso dal primo scatto: ±{num(fascia.straddle, 1)}</text>}
    </svg>
  );
}

/** Profilo 0DTE adesso (barre piene) e di prima (contorno). */
export function Confronto({ righe, prezzo }: {
  righe: { prezzo: number; adesso: number | null; prima: number | null; tag: string[] }[]; prezzo: number;
}) {
  if (!righe.length) return null;
  const riga = 13, sx = 66, W = 660, centro = sx + 220, meta = 200;
  const top = Math.max(...righe.flatMap((r) => [Math.abs(r.adesso ?? 0), Math.abs(r.prima ?? 0)]), 1e-9);
  const H = riga * righe.length + 10;
  const alto = righe[0].prezzo, basso = righe[righe.length - 1].prezzo;
  const yP = alto > basso && basso <= prezzo && prezzo <= alto
    ? 5 + ((alto - prezzo) / (alto - basso)) * riga * (righe.length - 1) + riga / 2 : null;
  return (
    <svg {...svgProps(W, H, "Profilo gamma adesso e di prima")}>
      <line x1={centro} x2={centro} y1={0} y2={H} stroke="#555" />
      {righe.map((r, i) => {
        const y = 5 + i * riga;
        return (
          <g key={r.prezzo}>
            {([[r.adesso, true], [r.prima, false]] as [number | null, boolean][]).map(([n, piena]) => {
              if (n === null) return null;
              const lung = (Math.abs(n) / top) * meta, col = n >= 0 ? C.pos : C.neg;
              return <rect key={String(piena)} x={n >= 0 ? centro : centro - lung} y={y + 2} width={lung} height={riga - 4}
                           {...(piena ? { fill: col, fillOpacity: 0.85 } : { fill: "none", stroke: "#e4e7eb", strokeOpacity: 0.75 })} />;
            })}
            <text x={sx - 8} y={y + 10} fill="#9aa3ad" fontSize={10} textAnchor="end">{r.prezzo.toFixed(2)}</text>
            {r.tag.map((t, j) => (
              <text key={t} x={centro + meta + 6 + j * 70} y={y + 10} fill={t.endsWith("prima") ? "#9aa3ad" : C.flip} fontSize={10}>{t}</text>
            ))}
          </g>
        );
      })}
      {yP !== null && <line x1={sx} x2={W} y1={yP} y2={yP} stroke={C.prezzo} strokeDasharray="5 4" />}
    </svg>
  );
}
