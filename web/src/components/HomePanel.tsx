// Home: la pagina d'apertura del desk. Mette insieme quello che le altre schede sanno già, senza API nuove:
// cosa c'è da guardare (servizi in errore, avvisi e critiche dal vivo, conti vicini al MLL o da confermare,
// CANDIDATE del Paperlab, strategie ferme, catene del Lab rotte), i conti prop e live, lo stato dei servizi e gli
// scatti GEX di oggi. Ogni voce porta alla scheda o alla sezione che la riguarda.
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { gex, oraRoma } from "@/lib/gex";
import { lab } from "@/lib/lab";
import { useSpie, type Esito } from "./Spie";
import { apriSezione, Stato, type ToniStato } from "./gex/ui";
import { Conti, StatoSentinella } from "./lab/Conti";

const vaiA = "inline-flex h-10 items-center rounded border border-border-strong px-3 text-[13px] font-medium text-fg hover:border-accent hover:text-accent";
const TONO_SPIA: Record<Esito["stato"], ToniStato> = { ok: "ok", ko: "problema", giu: "attenzione", attesa: "attesa" };
const TONO_SLOT: Record<string, ToniStato> = { ok: "ok", errore: "problema", saltato: "problema", "in attesa": "attesa", weekend: "fuori" };

// link: un'altra scheda (#lab/prop); sezione: una sezione di questa pagina (i conti)
type Voce = { tono: ToniStato; testo: ReactNode; dove: string; link?: string; sezione?: string };

function Riquadro({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded border border-border bg-bg-panel p-4">
      <h2 className="mb-3 font-mono text-[11px] tracking-wide text-fg-muted">{titolo}</h2>
      {children}
    </section>
  );
}

export function HomePanel() {
  const spie = useSpie();
  const g = useQuery({ queryKey: ["gex-stato"], queryFn: gex.stato, refetchInterval: 60_000, retry: 1 });
  const ver = useQuery({ queryKey: ["lab-verifica"], queryFn: lab.verifica, refetchInterval: 300_000, retry: 1 });
  const vivo = useQuery({ queryKey: ["lab-dal-vivo", "prop"], queryFn: () => lab.dalVivo("prop"), refetchInterval: 60_000, retry: 1 });
  const pl = useQuery({ queryKey: ["lab-paperlab", false], queryFn: () => lab.paperlab(false), refetchInterval: 60_000, retry: 1 });
  const st = useQuery({ queryKey: ["lab-strategie"], queryFn: lab.strategie, retry: 1 });
  const cp = useQuery({ queryKey: ["lab-conti", "prop"], queryFn: () => lab.conti("prop"), retry: 1 });
  const cl = useQuery({ queryKey: ["lab-conti", "live"], queryFn: () => lab.conti("live"), retry: 1 });

  const voci: Voce[] = [];
  const nomi = { gex: "GEX", raccolta: "Raccolta", bridge: "Bridge" } as const;
  const dove = { gex: "#gex", raccolta: "#raccolta", bridge: "#raccolta" } as const;
  (Object.keys(nomi) as (keyof typeof nomi)[]).forEach((k) => {
    const s = spie[k];
    if (s.stato === "ko" || s.stato === "giu")
      voci.push({ tono: TONO_SPIA[s.stato], testo: <><b className="font-medium">{nomi[k]}</b>: {s.testo}</>, dove: nomi[k], link: dove[k] });
  });
  if (ver.data && !ver.data.ok)
    voci.push({ tono: "problema", testo: "Una catena del Lab è rotta: qualcosa è stato modificato dopo essere stato scritto.", dove: "Integrità", link: "#lab/integrita" });
  for (const r of vivo.data?.strategie ?? []) {
    if (r.stato === "critica" || r.stato === "avviso")
      voci.push({ tono: r.stato === "critica" ? "problema" : "attenzione", testo: <>Dal vivo, <span className="font-mono">{r.slug}</span>: {r.stato}{r.prima && r.prima !== r.stato ? ` (prima ${r.prima})` : ""}</>,
                  dove: "Prop", link: "#lab/prop" });
  }
  for (const s of st.data?.strategie ?? []) {
    if (s.ferma.length)
      voci.push({ tono: "attenzione", testo: <>Ferma, <span className="font-mono">{s.slug}</span>: la replica in MultiCharts di {s.ferma.join(", ")} non regge.</>,
                  dove: "Strategia", link: `#lab/s/${encodeURIComponent(s.slug)}` });
  }
  // i conti: un fail da confermare chiede una decisione; il MLL sotto un quarto della distanza piena è un pericolo
  ([["prop", cp.data], ["live", cl.data]] as const).forEach(([dest, d]) => {
    for (const x of d?.conti ?? []) {
      const c = x.versione.corpo;
      const v = x.dal_vivo;
      const sezione = `home-conti-${dest}`;
      if (c.esito === "fail da confermare")
        voci.push({ tono: "attenzione", testo: <>Conto <span className="font-mono">{x.id}</span>: fail da confermare.</>, dove: `Conti ${dest}`, sezione });
      else if ((c.esito === "aperto" || c.esito === "funded") && v?.distanza != null && v.mll && v.distanza / v.mll < 0.25)
        voci.push({ tono: v.distanza <= 0 ? "problema" : "attenzione",
                    testo: <>Conto <span className="font-mono">{x.id}</span>: il MLL è a ${Math.round(v.distanza).toLocaleString("it-IT")}.</>, dove: `Conti ${dest}`, sezione });
    }
  });
  const candidati = (pl.data?.genomi ?? []).filter((x) => x.stato === "CANDIDATE" && !x.proposta);
  if (candidati.length)
    voci.push({ tono: "ok", testo: <>{candidati.length} {candidati.length === 1 ? "genoma CANDIDATE" : "genomi CANDIDATE"} da proporre nel Paperlab
                  {pl.data ? ` (per caso se ne aspettano circa ${pl.data.falsi_attesi.toLocaleString("it-IT", { maximumFractionDigits: 1 })})` : ""}</>,
                dove: "Paperlab", link: "#lab/paperlab" });
  const ordine: ToniStato[] = ["problema", "attenzione", "ok", "attesa", "fuori"];
  voci.sort((a, b) => ordine.indexOf(a.tono) - ordine.indexOf(b.tono));

  const caricando = [g, ver, vivo, pl, st, cp, cl].some((q) => q.isLoading);
  const oggi = new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  const servizi: [string, Esito, string][] = [
    ["GEX · feed CBOE", spie.gex, "#gex"], ["Raccolta · datalake", spie.raccolta, "#raccolta"], ["Bridge · VPS e barre", spie.bridge, "#raccolta"],
  ];

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[1180px] space-y-4 p-4">
        <header>
          <h1 className="text-xl font-semibold">Home</h1>
          <p className="text-xs text-fg-muted">{oggi}</p>
        </header>

        <Riquadro titolo="DA GUARDARE">
          {voci.length ? (
            <ul className="divide-y divide-border">
              {voci.map((v, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-[13px]">
                  <span className="min-w-0 flex-1"><Stato tono={v.tono} className="whitespace-normal">{v.testo}</Stato></span>
                  {v.sezione ? (
                    <button type="button" onClick={() => apriSezione(v.sezione!)} className={vaiA}>{v.dove} ↓</button>
                  ) : (
                    <a href={v.link} className={vaiA}>{v.dove} →</a>
                  )}
                </li>
              ))}
            </ul>
          ) : caricando ? <p className="text-xs text-fg-muted">controllo…</p>
            : <Stato tono="ok" className="text-[13px]">Niente da guardare.</Stato>}
        </Riquadro>

        <Conti dest="prop" id="home-conti-prop" titolo="Conti prop" aperta />
        <Conti dest="live" id="home-conti-live" titolo="Conti live" aperta />

        <div className="grid gap-4 lg:grid-cols-2">
          <Riquadro titolo="SERVIZI">
            <ul className="space-y-2 text-[13px]">
              {servizi.map(([nome, s, link]) => (
                <li key={nome} className="flex items-baseline gap-3">
                  <a href={link} className="w-48 shrink-0 hover:text-accent hover:underline"><Stato tono={TONO_SPIA[s.stato]}>{nome}</Stato></a>
                  <span className="min-w-0 truncate text-xs text-fg-muted" title={s.testo}>{s.testo}</span>
                </li>
              ))}
              <li className="flex items-baseline gap-3">
                <a href="#lab/integrita" className="w-48 shrink-0 hover:text-accent hover:underline">
                  <Stato tono={!ver.data ? (ver.isError ? "attenzione" : "attesa") : ver.data.ok ? "ok" : "problema"}>Lab · catene</Stato>
                </a>
                <span className="text-xs text-fg-muted">{ver.isError ? "il Lab non risponde" : !ver.data ? "controllo…" : ver.data.ok ? "integre" : "una catena è rotta"}</span>
              </li>
              <li><StatoSentinella /></li>
            </ul>
          </Riquadro>

          <Riquadro titolo="GEX · SCATTI DI OGGI">
            {g.data ? (
              <>
                <p className="mb-2 text-xs text-fg-muted">prossimo scatto automatico {oraRoma(g.data.prossimo)}</p>
                <ul className="flex flex-wrap gap-2 text-xs">
                  {g.data.slot.map((x) => (
                    <li key={x.ora_ny + x.indice} className="rounded border border-border px-2.5 py-1.5">
                      <Stato tono={TONO_SLOT[x.esito] ?? "attesa"}><span className="font-mono">{x.ora_ny} NY</span> · {x.nome}</Stato>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="text-xs text-fg-muted">{g.isError ? "cboe-gex non risponde" : "controllo…"}</p>}
          </Riquadro>
        </div>
      </div>
    </div>
  );
}
