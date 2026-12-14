// Scheda Raccolta: le fonti del datalake raggruppate per area (Book prop, Fondamentali, Macro, Crypto, Grano,
// Sistema). Ogni fonte è una scheda con tutto quello che la riguarda: bottone, orario (automatico sì/no, giorni,
// ora), chiavi che servono, impostazioni (strumenti, date...), ultimo esito; per MultiCharts anche il caricamento
// dei CSV. A destra il log della fonte scelta.
// Backend: datalake/src/datalake/raccolta.py (via /api/raccolta). In locale il pianificatore è spento:
// gli orari si salvano ma parte tutto dal bottone. Le chiavi stanno nel .env di mario-desk/locale (le passa il compose):
// qui si vede solo se ci sono.
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Play, Upload } from "lucide-react";
import { api, type BridgeDatalake, type Campo, type Lavoro, type Orario, type ValoreCampo } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Avvisi, Bottone, Stato, type ToniStato } from "./gex/ui";

const GIORNI = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"];
const MODI: Record<string, string> = { "": "normale", "--full": "completo", "--replace": "sostituisci" };

// L'orario di una fonte: automatico sì/no, giorni, ora. Stato locale, così il refetch della lista
// (ogni 2-15 s) non cancella quello che stai scrivendo; si salva al clic, l'ora quando esci dal campo.
function OrarioCella({ l, acceso }: { l: Lavoro; acceso: boolean }) {
  const qc = useQueryClient();
  const [o, setO] = useState<Orario>(l.orario);
  const [errore, setErrore] = useState<string | null>(null);
  useEffect(() => { setO(l.orario); }, [l.orario.modificato, l.orario.automatico, l.orario.ora, l.orario.giorni.join()]);  // eslint-disable-line react-hooks/exhaustive-deps

  const salva = useMutation({
    mutationFn: (n: Orario) => api.raccoltaOrario(l.id, { automatico: n.automatico, giorni: n.giorni, ora: n.ora }),
    onMutate: () => setErrore(null),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["raccolta"] }),
    onError: (e: Error) => { setErrore(e.message); setO(l.orario); },
  });
  const cambia = (n: Orario) => { setO(n); salva.mutate(n); };
  const giorno = (d: number) => {
    const g = o.giorni.includes(d) ? o.giorni.filter((x) => x !== d) : [...o.giorni, d].sort();
    if (g.length) cambia({ ...o, giorni: g });
  };
  const fuori = !o.automatico || !acceso;

  return (
    <div>
      <label className="flex items-center gap-1.5 font-mono text-[11px]">
        <input type="checkbox" checked={o.automatico} onChange={(e) => cambia({ ...o, automatico: e.target.checked })}
               className="accent-accent" />
        <span className={o.automatico && acceso ? "text-fg" : "text-fg-dim"}>
          {!o.automatico ? "a mano" : acceso ? "automatico" : "automatico (qui no)"}
        </span>
      </label>
      <div role="group" aria-label="Giorni" className={cn("mt-1.5 flex flex-wrap items-center gap-1", fuori && "opacity-50")}>
        {GIORNI.map((g, d) => (
          <button key={g} type="button" onClick={() => giorno(d)} aria-pressed={o.giorni.includes(d)}
                  className={cn("h-10 w-10 rounded font-mono text-[11px]",
                                o.giorni.includes(d) ? "bg-accent text-bg" : "border border-border-strong text-fg-muted hover:bg-bg-elevated")}>
            {g}
          </button>
        ))}
        <input type="time" value={o.ora} onChange={(e) => setO({ ...o, ora: e.target.value })}
               onBlur={() => { if (o.ora && o.ora !== l.orario.ora) salva.mutate(o); }}
               onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
               aria-label="Ora" className="ml-1 h-10 rounded border border-border-strong bg-bg-panel px-2 font-mono text-xs text-fg" />
      </div>
      {errore && <div className="mt-1 max-w-[200px] text-[10px] text-red-400">{errore}</div>}
    </div>
  );
}

function quando(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

const CHIAVE_CHIUSI = "raccolta-gruppi-chiusi";

function leggiChiusi(): string[] {
  try { return JSON.parse(localStorage.getItem(CHIAVE_CHIUSI) ?? "[]"); } catch { return []; }
}

const esitoDi = (l: Lavoro) => (l.in_corso ? "in corso" : l.ultimo?.esito ?? "mai");
const tonoEsito = (e: string): ToniStato => (e === "ok" ? "ok" : e === "errore" ? "problema" : "attesa");

export function RaccoltaPanel() {
  const qc = useQueryClient();
  const [aperto, setAperto] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [chiusi, setChiusi] = useState<string[]>(leggiChiusi);

  const elenco = useQuery({
    queryKey: ["raccolta"],
    queryFn: api.raccolta,
    refetchInterval: (q) => (q.state.data?.in_corso ? 2000 : 15000),
  });
  const occupato = elenco.data?.in_corso?.id ?? null;
  const logId = aperto ?? occupato;
  const log = useQuery({
    queryKey: ["raccolta-log", logId],
    queryFn: () => api.raccoltaLog(logId!),
    enabled: !!logId,
    refetchInterval: (q) => (q.state.data?.in_corso ? 1500 : false),
  });

  const avvia = useMutation({
    mutationFn: ({ id, modo }: { id: string; modo?: string }) => api.raccoltaAvvia(id, modo),
    onMutate: () => setErrore(null),
    onSuccess: (_d, v) => {
      setAperto(v.id);
      qc.invalidateQueries({ queryKey: ["raccolta"] });
      qc.invalidateQueries({ queryKey: ["raccolta-log", v.id] });
    },
    onError: (e: Error) => setErrore(e.message),
  });

  const giraGruppo = (g: string) => {
    const n = chiusi.includes(g) ? chiusi.filter((x) => x !== g) : [...chiusi, g];
    setChiusi(n);
    try { localStorage.setItem(CHIAVE_CHIUSI, JSON.stringify(n)); } catch { /* storage non disponibile */ }
  };

  const d = elenco.data;
  const gruppi = d ? [...d.gruppi, ...new Set(d.lavori.map((l) => l.gruppo).filter((g) => !d.gruppi.includes(g)))] : [];

  const scelta = d?.lavori.find((l) => l.id === logId);
  const tutte = d?.lavori ?? [];
  const inErrore = tutte.filter((l) => esitoDi(l) === "errore").length;
  const senzaChiave = tutte.filter((l) => l.chiavi.some((k) => !k.presente)).length;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[1360px] space-y-4 p-4">
        <header>
          <h1 className="text-xl font-semibold">Raccolta</h1>
          {d && (
            <p className="flex flex-wrap gap-x-2 text-xs text-fg-muted">
              <span>{tutte.length} fonti in {gruppi.length} gruppi · {tutte.filter((l) => l.orario.automatico).length} automatiche</span>
              {inErrore > 0 && <Stato tono="problema">{inErrore} in errore</Stato>}
              {senzaChiave > 0 && <Stato tono="attenzione">{senzaChiave} senza chiave</Stato>}
            </p>
          )}
        </header>
        <Avvisi testi={[errore, elenco.isError ? `datalake non risponde: ${String(elenco.error)}` : null]} />
        {d && !d.pianificatore && (
          <Avvisi tono="info" testi={["In locale la raccolta è sempre a mano (il Mac non è sempre acceso): gli orari si salvano, ma qui " +
            "parte tutto dal bottone Avvia. Partono da soli solo dove il pianificatore è acceso."]} />
        )}
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-[999_1_600px] space-y-3">
            {d && gruppi.map((g) => {
              const lavori = d.lavori.filter((l) => l.gruppo === g);
              if (!lavori.length) return null;
              const chiuso = chiusi.includes(g);
              const errori = lavori.filter((l) => esitoDi(l) === "errore").length;
              const auto = lavori.filter((l) => l.orario.automatico).length;
              return (
                <section key={g}>
                  <button type="button" onClick={() => giraGruppo(g)} aria-expanded={!chiuso}
                          className="flex w-full flex-wrap items-center gap-x-2 rounded py-2 text-left text-xs text-fg-muted hover:text-fg">
                    {chiuso ? <ChevronRight aria-hidden className="h-4 w-4" /> : <ChevronDown aria-hidden className="h-4 w-4" />}
                    <span className="text-sm font-semibold text-fg">{g}</span>
                    <span>{lavori.length} {lavori.length === 1 ? "fonte" : "fonti"}{auto ? ` · ${auto} automatiche` : ""}</span>
                    {errori > 0 && <Stato tono="problema">{errori} in errore</Stato>}
                    {lavori.some((l) => l.in_corso) && <Stato tono="attesa">in corso</Stato>}
                  </button>
                  {!chiuso && (
                    <div className="overflow-x-auto rounded border border-border bg-bg-panel">
                      <table className="w-full text-[13px]">
                        <thead>
                          <tr className="text-left font-mono text-[11px] tracking-wide text-fg-muted">
                            <th scope="col" className="w-[36%] border-b border-border-strong px-3 py-2 font-normal">FONTE</th>
                            <th scope="col" className="w-[24%] border-b border-border-strong px-3 py-2 font-normal">ORARIO</th>
                            <th scope="col" className="w-[24%] border-b border-border-strong px-3 py-2 font-normal">ULTIMO GIRO</th>
                            <th scope="col" className="border-b border-border-strong px-3 py-2"><span className="sr-only">Azione</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {lavori.map((l) => (
                            <RigaFonte key={l.id} l={l} aperta={logId === l.id} occupato={!!occupato}
                                       onApri={() => setAperto(aperto === l.id ? null : l.id)}
                                       onAvvia={() => avvia.mutate({ id: l.id, modo: l.modi.length ? l.modi[0] : undefined })} />
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
          <aside aria-label={scelta ? scelta.nome : "Fonte"} className="min-w-0 flex-[1_1_400px] rounded border border-border bg-bg-panel lg:sticky lg:top-4">
            {scelta && d ? (
              <DettaglioFonte key={scelta.id} l={scelta} pianificatore={d.pianificatore} occupato={!!occupato}
                              onChiudi={() => setAperto(null)} onAvvia={(modo) => avvia.mutate({ id: scelta.id, modo })}
                              log={logId ? (log.data?.righe.join("\n") || "nessun log: questo lavoro non è ancora partito") : ""}
                              logInCorso={!!log.data?.in_corso}
                              multicharts={scelta.id === "multicharts" ? d.multicharts : undefined}
                              bridge={scelta.id === "multicharts" ? d.bridge : undefined} />
            ) : (
              <p className="p-4 text-xs text-fg-muted">Apri una fonte per vederne orario, chiavi, impostazioni e log.</p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

// i giorni dell'orario in breve: ogni giorno, lun–ven, o l'elenco
function giorniTesto(g: number[]) {
  if (g.length === 7) return "ogni giorno";
  if (g.join() === "0,1,2,3,4") return "lun–ven";
  return g.map((d) => GIORNI[d]).join(" ");
}

// Una fonte nella tabella del suo gruppo: il nome apre il dettaglio a lato.
function RigaFonte({ l, aperta, occupato, onApri, onAvvia }: {
  l: Lavoro; aperta: boolean; occupato: boolean; onApri: () => void; onAvvia: () => void;
}) {
  const esito = esitoDi(l);
  const manca = l.chiavi.filter((k) => !k.presente);
  const cambiati = l.campi.filter((c) => c.cambiato).length;
  const td = cn("border-b border-border px-3 py-2 align-middle group-last:border-b-0", aperta && "bg-accent/5");
  return (
    <tr className="group">
      <td className={td}>
        <button type="button" onClick={onApri} aria-expanded={aperta}
                className={cn("text-left font-medium hover:text-accent hover:underline", aperta ? "text-accent" : "text-fg")}>
          {l.nome}
        </button>
        {(manca.length > 0 || cambiati > 0) && (
          <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px]">
            {manca.length > 0 && <Stato tono="attenzione">manca {manca.map((k) => k.nome).join(", ")}</Stato>}
            {cambiati > 0 && <span className="text-fg-muted">{cambiati} {cambiati === 1 ? "impostazione cambiata" : "impostazioni cambiate"}</span>}
          </div>
        )}
      </td>
      <td className={cn(td, "font-mono text-xs")}>
        {l.orario.automatico ? `${giorniTesto(l.orario.giorni)} ${l.orario.ora}` : <Stato tono="fuori">a mano</Stato>}
      </td>
      <td className={cn(td, "text-xs")}>
        <Stato tono={tonoEsito(esito)}>{esito}</Stato>
        {l.ultimo && <span className="ml-2 font-mono text-[11px] text-fg-dim">{quando(l.ultimo.avviato)} · {l.ultimo.secondi}s</span>}
      </td>
      <td className={cn(td, "text-right")}>
        {l.in_corso ? <span className="text-xs text-fg-muted">sta girando</span>
          : manca.length ? <span className="text-xs text-fg-muted">serve la chiave</span>
          : (
            <button type="button" disabled={occupato} onClick={onAvvia} title={occupato ? "sta girando un altro lavoro" : undefined}
                    className="inline-flex h-10 items-center gap-1.5 rounded border border-border-strong px-3 text-[13px] font-medium text-fg hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-30">
              <Play aria-hidden className="h-3 w-3" /> {esito === "errore" ? "Riprova" : "Avvia"}
            </button>
          )}
      </td>
    </tr>
  );
}

// La fonte aperta, a lato: orario, chiavi, impostazioni, caricamento MultiCharts, modo e avvio, log.
function DettaglioFonte({ l, pianificatore, occupato, onChiudi, onAvvia, log, logInCorso, multicharts, bridge }: {
  l: Lavoro; pianificatore: boolean; occupato: boolean; onChiudi: () => void; onAvvia: (modo?: string) => void;
  log: string; logInCorso: boolean;
  multicharts?: { nome: string; mb: number | null; caricato: string | null }[];
  bridge?: BridgeDatalake;
}) {
  const [modo, setModo] = useState(l.modi[0] ?? "");
  const manca = l.chiavi.filter((k) => !k.presente);
  return (
    <div className="space-y-4 p-4 text-xs">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-fg">{l.nome}</h2>
          <p className="text-fg-muted">{l.descrizione}</p>
        </div>
        <button type="button" onClick={onChiudi} aria-label="Chiudi"
                className="h-10 w-10 shrink-0 rounded border border-border-strong text-base text-fg-muted hover:text-fg">×</button>
      </div>
      <Riga titolo="ORARIO"><OrarioCella l={l} acceso={pianificatore} /></Riga>
      {l.chiavi.length > 0 && (
        <Riga titolo="CHIAVI">
          <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px]">
            {l.chiavi.map((k) => <Stato key={k.nome} tono={k.presente ? "ok" : "attenzione"}>{k.nome}</Stato>)}
          </div>
          {manca.length > 0 && <div className="mt-1 text-[11px] text-fg-dim">Si mettono in mario-desk/locale/.env, poi docker compose up -d datalake: qui non si scrivono.</div>}
        </Riga>
      )}
      {l.campi.length > 0 && <Riga titolo="IMPOSTAZIONI"><Impostazioni l={l} /></Riga>}
      {multicharts && <CaricaMultiCharts file={multicharts} bridge={bridge} />}
      <div className="flex flex-wrap items-center gap-2">
        {l.modi.length > 0 && (
          <label className="flex items-center gap-2 text-fg-muted">Modo
            <select value={modo} onChange={(e) => setModo(e.target.value)}
                    className="h-10 rounded border border-border-strong bg-bg-panel px-1.5 font-mono text-xs text-fg">
              {l.modi.map((m) => <option key={m} value={m}>{MODI[m] ?? m}</option>)}
            </select>
          </label>
        )}
        <Bottone primo className="ml-auto" disabled={occupato || manca.length > 0} onClick={() => onAvvia(l.modi.length ? modo : undefined)}
                 title={manca.length ? `mancano ${manca.map((k) => k.nome).join(", ")}` : occupato ? "sta girando un altro lavoro" : undefined}>
          Avvia ora
        </Bottone>
      </div>
      <Riga titolo={`LOG${logInCorso ? " · in corso…" : ""}`}>
        <pre className="max-h-[420px] min-h-[120px] overflow-auto whitespace-pre-wrap rounded border border-border bg-bg p-3 font-mono text-[11px] leading-relaxed text-fg-muted">
          {log}
        </pre>
      </Riga>
    </div>
  );
}

function Riga({ titolo, children }: { titolo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="font-mono text-[11px] tracking-wide text-fg-dim">{titolo}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

// Le impostazioni di una fonte: una bozza locale (il refetch non cancella quello che scrivi), SALVA le manda
// tutte insieme; datalake tiene solo quelle diverse dal valore di partenza.
const testo = (c: Campo, v: ValoreCampo) => (c.tipo === "lista" && Array.isArray(v) ? v.join(", ") : v);
const uguali = (a: ValoreCampo, b: ValoreCampo) => JSON.stringify(a) === JSON.stringify(b);

function Impostazioni({ l }: { l: Lavoro }) {
  const qc = useQueryClient();
  const daServer = () => Object.fromEntries(l.campi.map((c) => [c.chiave, testo(c, c.valore)]));
  const [bozza, setBozza] = useState<Record<string, ValoreCampo>>(daServer);
  const [errore, setErrore] = useState<string | null>(null);
  const firma = JSON.stringify(l.campi.map((c) => c.valore));
  useEffect(() => { setBozza(daServer()); }, [firma]);  // eslint-disable-line react-hooks/exhaustive-deps

  const salva = useMutation({
    mutationFn: (v: Record<string, ValoreCampo>) => api.raccoltaImpostazioni(l.id, v),
    onMutate: () => setErrore(null),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["raccolta"] }),
    onError: (e: Error) => setErrore(e.message),
  });
  const modificata = l.campi.some((c) => !uguali(bozza[c.chiave], testo(c, c.valore)));
  const diPartenza = l.campi.every((c) => uguali(c.valore, c.predefinito));
  const metti = (k: string, v: ValoreCampo) => setBozza({ ...bozza, [k]: v });

  return (
    <div className="space-y-2.5">
      {l.campi.map((c) => (
        <div key={c.chiave}>
          <div className="mb-1 flex items-center gap-1.5 text-[11px] text-fg">
            {c.etichetta}
            {c.cambiato && <span title="diverso dal valore di partenza" className="h-1.5 w-1.5 rounded-full bg-accent" />}
          </div>
          <CampoInput c={c} v={bozza[c.chiave]} onChange={(v) => metti(c.chiave, v)} />
          {c.aiuto && <div className="mt-0.5 text-[10px] text-fg-dim">{c.aiuto}</div>}
        </div>
      ))}
      <div className="flex items-center gap-2 pt-1">
        <button disabled={!modificata || salva.isPending} onClick={() => salva.mutate(bozza)}
                className="rounded bg-accent px-2 py-1 font-mono text-[11px] text-bg hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-30">
          {salva.isPending ? "SALVO…" : "SALVA"}
        </button>
        {modificata && (
          <button onClick={() => { setBozza(daServer()); setErrore(null); }}
                  className="rounded border border-border px-2 py-1 font-mono text-[11px] text-fg-muted hover:bg-bg-panel">ANNULLA</button>
        )}
        {!diPartenza && (
          <button onClick={() => salva.mutate(Object.fromEntries(l.campi.map((c) => [c.chiave, c.predefinito])))}
                  className="rounded border border-border px-2 py-1 font-mono text-[11px] text-fg-muted hover:bg-bg-panel">VALORI DI PARTENZA</button>
        )}
      </div>
      {errore && <div className="text-[11px] text-red-400">{errore}</div>}
      <div className="text-[10px] text-fg-dim">Valgono dal prossimo AVVIA (o dal prossimo giro automatico).</div>
    </div>
  );
}

const INPUT = "rounded border border-border bg-bg-panel px-1.5 py-0.5 font-mono text-[11px] text-fg";

function CampoInput({ c, v, onChange }: { c: Campo; v: ValoreCampo; onChange: (v: ValoreCampo) => void }) {
  if (c.tipo === "si_no")
    return <input type="checkbox" checked={v === true} onChange={(e) => onChange(e.target.checked)} className="accent-accent" />;
  if (c.tipo === "scelta") {
    const scelti = Array.isArray(v) ? v : [];
    const gira = (o: string) => onChange(scelti.includes(o) ? scelti.filter((x) => x !== o) : c.opzioni.filter((x) => x === o || scelti.includes(x)));
    return (
      <div>
        <div className="flex max-h-40 flex-wrap gap-1 overflow-y-auto">
          {c.opzioni.map((o) => (
            <button key={o} type="button" onClick={() => gira(o)}
                    className={cn("rounded-sm px-1.5 py-0.5 font-mono text-[10px]",
                                  scelti.includes(o) ? "bg-accent text-bg" : "border border-border text-fg-dim hover:bg-bg-panel")}>
              {o}
            </button>
          ))}
        </div>
        {c.opzioni.length > 3 && (
          <div className="mt-1 flex gap-2 font-mono text-[10px] text-fg-dim">
            <span>{scelti.length} di {c.opzioni.length}</span>
            <button type="button" className="hover:text-fg" onClick={() => onChange([...c.opzioni])}>tutti</button>
          </div>
        )}
      </div>
    );
  }
  if (c.tipo === "numero")
    return <input type="number" min={0} step={1} value={String(v ?? "")} onChange={(e) => onChange(e.target.value)} className={cn(INPUT, "w-32")} />;
  if (c.tipo === "data")
    return <input type="date" value={String(v ?? "")} onChange={(e) => onChange(e.target.value)} className={INPUT} />;
  return <input type="text" value={String(v ?? "")} onChange={(e) => onChange(e.target.value)} className={cn(INPUT, "w-full")}
                placeholder={c.tipo === "lista" ? "separati da virgola" : ""} />;
}

function CaricaMultiCharts({ file, bridge }: {
  file: { nome: string; mb: number | null; caricato: string | null }[]; bridge?: BridgeDatalake;
}) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [stato, setStato] = useState<string | null>(null);

  const carica = async (lista: FileList | null) => {
    if (!lista?.length) return;
    const ammessi = new Set(file.map((f) => f.nome));
    for (const f of Array.from(lista)) {
      if (!ammessi.has(f.name)) { setStato(`${f.name}: nome non previsto (servono ${[...ammessi].join(", ")})`); return; }
    }
    for (const f of Array.from(lista)) {
      setStato(`carico ${f.name} (${(f.size / 1e6).toFixed(0)} MB)…`);
      try { await api.caricaMultiCharts(f); } catch (e) { setStato(String(e)); return; }
    }
    setStato(`caricati ${lista.length} file: ora premi AVVIA qui sopra`);
    qc.invalidateQueries({ queryKey: ["raccolta"] });
    if (input.current) input.current.value = "";
  };

  return (
    <div className="border-t border-border pt-3">
      <h2 className="mb-1 font-mono text-[10px] tracking-wide text-fg-dim">CSV MULTICHARTS</h2>
      <p className="mb-3 text-xs text-fg-dim">
        I file esportati da ExportBars sul VPS. {bridge?.configurato
          ? "Arrivano dal bridge da soli (ogni 10 minuti, se il Mac è acceso) e «Barre MultiCharts» parte da sé; il caricamento a mano resta per le emergenze."
          : "Si caricano qui, poi «Barre MultiCharts» li porta nel datalake (il bridge non è configurato: BRIDGE_URL, BRIDGE_TOKEN)."}
      </p>
      {!!bridge?.da_sostituire.length && (
        <div className="mb-3 rounded border border-red-500/40 bg-red-500/10 px-2 py-1.5 text-xs text-red-300">
          Storico nuovo dal VPS ({bridge.da_sostituire.join(", ")}): il motore del Lab lo usa già, ma per bronze/silver/gold
          lancia «sostituisci» qui sopra. Fino ad allora gli aggiornamenti automatici aspettano.
        </div>
      )}
      {bridge?.errore && <div className="mb-3 text-xs text-red-400">bridge: {bridge.errore}</div>}
      <table className="mb-3 w-full text-xs">
        <tbody>
          {file.map((f) => (
            <tr key={f.nome} className="border-t border-border">
              <td className="py-1.5 font-mono">{f.nome}</td>
              <td className="py-1.5 font-mono text-fg-muted">{f.mb === null ? "non caricato" : `${f.mb} MB`}</td>
              <td className="py-1.5 font-mono text-fg-dim">{quando(f.caricato)}</td>
              {bridge?.configurato && (
                <td className="py-1.5 font-mono text-fg-dim">{bridge.file[f.nome] ? "dal bridge" : ""}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <input ref={input} type="file" accept=".csv" multiple className="hidden" onChange={(e) => carica(e.target.files)} />
      <button onClick={() => input.current?.click()}
              className="inline-flex items-center gap-1 rounded border border-border-strong px-2 py-1 font-mono text-[11px] hover:bg-bg-elevated">
        <Upload className="h-3 w-3" /> SCEGLI I CSV
      </button>
      {stato && <div className="mt-2 text-xs text-fg-muted">{stato}</div>}
    </div>
  );
}
