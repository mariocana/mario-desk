// Replay: rivedere una giornata minuto per minuto, barre SPX a 1 minuto + livelli live come
// arrivavano (di default con i 15 minuti di ritardo del dato CBOE). Dati: GET /gex/api/replay?d=
import { useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { gex, giorno, type LiveReplay } from "@/lib/gex";
import { Avvisi, Bottone, Campo, Dati, Nota, Pannello, Scelta, Tabella, Spiegazione } from "./ui";

const LV: [keyof LiveReplay, string, string, boolean][] = [
  ["flip", "flip", "#f0c040", false], ["gamma_max", "gamma max", "#4caf50", false], ["put_max", "put più forte", "#d76ad0", false],
  ["c1", "C1", "#7bc67e", true], ["c2", "C2", "#7bc67e", true], ["c3", "C3", "#7bc67e", true],
  ["p1", "P1", "#e8837f", true], ["p2", "P2", "#e8837f", true], ["p3", "P3", "#e8837f", true],
];
const A = 570, B = 960, PASSO = 5, RITARDO = 15;
const hm = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3, 5);
const fmt = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

type Livello = { n: string; c: string; tr: boolean; p: number };

export function Replay() {
  const [d, setD] = useState<string | undefined>();
  const q = useQuery({ queryKey: ["gex-replay", d], queryFn: () => gex.replay(d), placeholderData: keepPreviousData });
  const r = q.data;
  if (q.isError) return <Avvisi testi={[`cboe-gex non risponde: ${(q.error as Error).message}`]} />;
  if (!r) return <div className="text-xs text-fg-muted">carico…</div>;
  return (
    <div className="space-y-4">
      <Pannello>
        <Campo etichetta="Giorno">
          <Scelta value={r.giorno ?? ""} onChange={(e) => setD(e.target.value)} className="w-56">
            {r.giorni.map((g) => <option key={g} value={g}>{giorno(g)}</option>)}
          </Scelta>
        </Campo>
      </Pannello>
      <Avvisi tono="attenzione" testi={[r.avviso]} />
      {!r.avviso && r.giorno && <Lettore key={r.giorno} live={r.live} barre={r.barre} dr={r.diff_roma_min ?? 360} />}
    </div>
  );
}

function Lettore({ live: liveRaw, barre: barreRaw, dr }: { live: LiveReplay[]; barre: [string, number, number, number, number][]; dr: number }) {
  const live = useMemo(() => liveRaw.map((x) => ({ ...x, m: hm(x.ora_ny) })), [liveRaw]);
  const barre = useMemo(() => barreRaw.map((b) => ({ m: hm(b[0]), o: b[1], h: b[2], l: b[3], c: b[4] })), [barreRaw]);
  const [T, setT] = useState(10 * 60 + 1);
  const [play, setPlay] = useState(false);
  const [vel, setVel] = useState(30);
  const [rit, setRit] = useState(true);
  const cv = useRef<HTMLCanvasElement>(null);
  const t = Math.floor(T);

  const livello = (tt: number) => { let x = null; const dd = rit ? RITARDO : 0; for (const l of live) { if (l.m + dd <= tt) x = l; else break; } return x; };
  const bs = barre.filter((b) => b.m <= t);
  const lv = livello(t);
  const off = (lv ? lv.offset : live[0]?.offset) ?? 0;
  const px = bs.length ? bs[bs.length - 1].c + off : null;
  const lvs: Livello[] = lv ? LV.filter(([k]) => lv[k] !== null).map(([k, n, c, tr]) => ({ n, c, tr, p: (lv[k] as number) + off })) : [];

  // animazione
  useEffect(() => {
    if (!play) return;
    let last = performance.now(), id = 0;
    const tick = (ts: number) => {
      const dt = (ts - last) / 1000; last = ts;
      setT((x) => { const n = x + (dt * vel) / 60; if (n >= B - 1) { setPlay(false); return B - 1; } return n; });
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [play, vel]);

  // tasti: spazio play, frecce 1 minuto (maiusc 5)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "SELECT" || (e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === " ") { e.preventDefault(); setPlay((p) => !p); }
      else if (e.key === "ArrowRight") vai(Math.floor(T) + (e.shiftKey ? 5 : 1));
      else if (e.key === "ArrowLeft") vai(Math.floor(T) - (e.shiftKey ? 5 : 1));
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  });
  const vai = (x: number) => { setPlay(false); setT(Math.max(A, Math.min(B - 1, x))); };

  // disegno
  useEffect(() => {
    const c = cv.current; if (!c) return;
    const disegna = () => {
      const ctx = c.getContext("2d")!, dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const ml = 8, mr = 118, mt = 10, mb = 34, pw = W - ml - mr, ph = H - mt - mb;
      const X = (m: number) => ml + ((m - A) / (B - A)) * pw;
      if (!bs.length || px === null) { ctx.fillStyle = "#9aa3ad"; ctx.font = "13px Inter"; ctx.fillText("Nessuna barra a questo orario", ml + 10, mt + 20); return; }
      let lo = Infinity, hi = -Infinity;
      for (const b of bs) { lo = Math.min(lo, b.l + off); hi = Math.max(hi, b.h + off); }
      if (hi - lo < 40) { const m = (hi + lo) / 2; lo = m - 20; hi = m + 20; }
      lo -= 12; hi += 12;
      for (const l of lvs) if (l.p >= lo - 25 && l.p <= hi + 25) { lo = Math.min(lo, l.p - 3); hi = Math.max(hi, l.p + 3); }
      const Y = (p: number) => mt + ((hi - p) / (hi - lo)) * ph;
      ctx.font = "11px Inter"; ctx.lineWidth = 1; ctx.setLineDash([]);
      const pg = hi - lo > 150 ? 50 : hi - lo > 60 ? 20 : 10;
      ctx.strokeStyle = "#262a31";
      for (let g = Math.ceil(lo / pg) * pg; g <= hi; g += pg) { ctx.beginPath(); ctx.moveTo(ml, Y(g)); ctx.lineTo(ml + pw, Y(g)); ctx.stroke(); }
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      for (let m = A; m <= B; m += 30) {
        ctx.strokeStyle = "#262a31"; ctx.beginPath(); ctx.moveTo(X(m), mt); ctx.lineTo(X(m), mt + ph); ctx.stroke();
        ctx.fillStyle = "#9aa3ad"; ctx.fillText(fmt(m + dr), X(m), mt + ph + 4); ctx.fillStyle = "#5d6570"; ctx.fillText(fmt(m) + " NY", X(m), mt + ph + 17);
      }
      const bw = Math.max(1, (pw / (B - A)) * 0.8);
      for (const b of bs) {
        const x = X(b.m) + bw / 2; ctx.strokeStyle = ctx.fillStyle = b.c >= b.o ? "#4caf50" : "#e05555";
        ctx.beginPath(); ctx.moveTo(x, Y(b.h + off)); ctx.lineTo(x, Y(b.l + off)); ctx.stroke();
        const y1 = Y(Math.max(b.o, b.c) + off), y2 = Y(Math.min(b.o, b.c) + off); ctx.fillRect(x - bw / 2, y1, bw, Math.max(1, y2 - y1));
      }
      let yp = -99;
      ctx.textBaseline = "middle";
      for (const l of lvs.filter((x) => x.p >= lo && x.p <= hi).sort((a, b) => b.p - a.p)) {
        const y = Y(l.p); ctx.strokeStyle = l.c; ctx.lineWidth = l.tr ? 1 : 1.6; ctx.setLineDash(l.tr ? [5, 4] : []);
        ctx.beginPath(); ctx.moveTo(ml, y); ctx.lineTo(ml + pw, y); ctx.stroke();
        const yl = Math.max(y, yp + 12); yp = yl; ctx.setLineDash([]); ctx.fillStyle = l.c; ctx.textAlign = "left"; ctx.fillText(`${l.n} ${l.p.toFixed(1)}`, ml + pw + 6, yl);
      }
      const yP = Y(px); ctx.setLineDash([2, 3]); ctx.strokeStyle = "#5aa9e6"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ml, yP); ctx.lineTo(ml + pw, yP); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#5aa9e6"; ctx.fillRect(ml + pw + 2, yP - 8, mr - 6, 16); ctx.fillStyle = "#0b1b2a"; ctx.textAlign = "left"; ctx.fillText(px.toFixed(2), ml + pw + 6, yP);
      ctx.strokeStyle = "#3a414b"; ctx.beginPath(); ctx.moveTo(X(t + 1), mt); ctx.lineTo(X(t + 1), mt + ph); ctx.stroke();
    };
    disegna();
    addEventListener("resize", disegna);
    return () => removeEventListener("resize", disegna);
  });

  let regime = "n.d.";
  if (lv && lv.flip !== null && px !== null) { const f = lv.flip + off; regime = px > f + PASSO ? "gamma positivo" : px < f - PASSO ? "gamma negativo" : "gamma flip"; }
  const ordinati = [...lvs].sort((a, b) => b.p - a.p);
  const vicino = px === null ? null : ordinati.reduce<Livello | null>((m, l) => (!m || Math.abs(l.p - px) < Math.abs(m.p - px) ? l : m), null);

  return (
    <>
      <Pannello>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Bottone primo onClick={() => { if (T >= B - 1) setT(A); setPlay(!play); }}>{play ? "Pausa" : "Play"}</Bottone>
          {[-5, -1, 1, 5].map((x) => <Bottone key={x} onClick={() => vai(t + x)}>{x > 0 ? `+${x}` : `−${-x}`}</Bottone>)}
          <Scelta value={vel} onChange={(e) => setVel(+e.target.value)}>
            {[1, 5, 10, 30, 60, 120].map((v) => <option key={v} value={v}>{v}x{v === 1 ? " (1 minuto al minuto)" : v === 60 ? " (1 minuto al secondo)" : ""}</option>)}
          </Scelta>
          <label className="flex items-center gap-2 text-[11px] text-fg-muted">
            <input type="checkbox" checked={rit} onChange={(e) => setRit(e.target.checked)} /> livelli in ritardo di 15 minuti, come nel live vero
          </label>
          <b className="ml-auto font-mono text-xs">{fmt(t + dr)} Roma · {fmt(t)} New York</b>
        </div>
        <input type="range" min={A} max={B - 1} step={1} value={t} onChange={(e) => { setPlay(false); setT(+e.target.value); }} className="w-full accent-amber-500" />
        <canvas ref={cv} className="mt-2 block h-[480px] w-full" />
        <Spiegazione>Prezzo ES stimato = SPX a 1 minuto + offset dello scatto. Orari sull'asse: Roma, sotto New York. I livelli sono a gradini: valgono fino al dato successivo. Tasti: spazio = play, frecce = 1 minuto (con maiusc 5).</Spiegazione>
      </Pannello>
      <div className="grid gap-4 lg:grid-cols-2">
        <Dati voci={[
          [px === null ? "–" : px.toFixed(2), "ES stimato"],
          [regime, "regime (prezzo contro flip)"],
          [lv ? `${fmt(lv.m + dr)} Roma${lv.m < 600 ? " (instabile)" : ""}` : "nessuno ancora", "ora del dato CBOE dei livelli"],
          [`${off >= 0 ? "+" : ""}${off}`, "offset ES−SPX"],
        ]} />
        <Pannello titolo="LIVELLI E DISTANZA DAL PREZZO">
          {!lv ? (
            <Nota>Il primo livello arriva circa alle {live[0] ? fmt(live[0].m + (rit ? RITARDO : 0) + dr) : "–"} Roma.</Nota>
          ) : (
            <Tabella testa={["LIVELLO", "PREZZO ES", "DISTANZA"]}>
              {ordinati.map((l) => (
                <tr key={l.n} className={l === vicino ? "bg-bg-elevated" : ""}>
                  <td style={{ color: l.c }}>{l.n}</td>
                  <td className="text-right font-mono">{l.p.toFixed(2)}</td>
                  <td className="text-right font-mono">{px === null ? "" : `${l.p - px >= 0 ? "+" : ""}${(l.p - px).toFixed(1)}`}</td>
                </tr>
              ))}
            </Tabella>
          )}
          <Nota>In evidenza il più vicino. Gli scatti prima delle 10:00 a New York sono instabili.</Nota>
        </Pannello>
      </div>
    </>
  );
}
