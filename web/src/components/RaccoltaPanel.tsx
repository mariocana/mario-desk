// Scheda Raccolta: ogni fonte del datalake con il suo bottone, l'orario automatico, l'ultimo
// esito e il log; sotto, il caricamento dei CSV MultiCharts esportati sul VPS.
// Backend: datalake/src/datalake/raccolta.py (via /api/raccolta).
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, Upload } from "lucide-react";
import { api, type Lavoro } from "@/lib/api";
import { cn } from "@/lib/cn";

const GIORNI = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"];
const MODI: Record<string, string> = { "": "normale", "--full": "completo", "--replace": "sostituisci" };

function orario(l: Lavoro) {
  if (!l.orario) return "solo a mano";
  const g = l.orario.giorni;
  const giorni = g.length === 5 && g.every((d, i) => d === i) ? "lun-ven" : g.map((d) => GIORNI[d]).join(" ");
  return `${giorni} ${l.orario.ora}`;
}

function quando(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function RaccoltaPanel() {
  const qc = useQueryClient();
  const [aperto, setAperto] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [modo, setModo] = useState("");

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

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <div className="flex w-[58%] min-w-[520px] flex-col overflow-y-auto border-r border-border p-4">
        <h2 className="mb-3 font-mono text-xs tracking-wide text-fg-muted">FONTI DEL DATALAKE</h2>
        {errore && <div className="mb-3 rounded border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-300">{errore}</div>}
        {elenco.isError && <div className="text-xs text-red-300">datalake non risponde: {String(elenco.error)}</div>}
        <table className="w-full text-xs">
          <thead className="text-left font-mono text-[10px] tracking-wide text-fg-dim">
            <tr><th className="pb-2">FONTE</th><th className="pb-2">AUTOMATICO</th><th className="pb-2">ULTIMO</th><th className="pb-2" /></tr>
          </thead>
          <tbody>
            {elenco.data?.lavori.map((l) => {
              const esito = l.in_corso ? "in corso" : l.ultimo?.esito ?? "mai";
              return (
                <tr key={l.id} onClick={() => setAperto(l.id)}
                    className={cn("cursor-pointer border-t border-border align-top hover:bg-bg-elevated", logId === l.id && "bg-bg-elevated")}>
                  <td className="py-2 pr-3">
                    <div className="font-medium text-fg">{l.nome}</div>
                    <div className="mt-0.5 text-fg-muted">{l.descrizione}</div>
                    {l.chiavi_mancanti.length > 0 && (
                      <div className="mt-1 text-amber-400">manca {l.chiavi_mancanti.join(", ")} nelle Variables di datalake</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 font-mono text-fg-muted">{orario(l)}</td>
                  <td className="whitespace-nowrap py-2 pr-3 font-mono">
                    <span className={cn(esito === "ok" && "text-green-400", esito === "errore" && "text-red-400",
                                        esito === "in corso" && "text-accent", esito === "mai" && "text-fg-dim")}>{esito}</span>
                    <div className="text-fg-dim">{quando(l.ultimo?.avviato)}{l.ultimo ? ` · ${l.ultimo.secondi}s` : ""}</div>
                  </td>
                  <td className="py-2 text-right">
                    {l.modi.length > 0 && (
                      <select value={modo} onClick={(e) => e.stopPropagation()} onChange={(e) => setModo(e.target.value)}
                              className="mr-2 rounded border border-border bg-bg-panel px-1 py-1 font-mono text-[11px]">
                        {l.modi.map((m) => <option key={m} value={m}>{MODI[m] ?? m}</option>)}
                      </select>
                    )}
                    <button
                      disabled={!!occupato || l.chiavi_mancanti.length > 0}
                      onClick={(e) => { e.stopPropagation(); avvia.mutate({ id: l.id, modo: l.modi.length ? modo : undefined }); }}
                      className="inline-flex items-center gap-1 rounded bg-accent px-2 py-1 font-mono text-[11px] text-bg hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-30">
                      <Play className="h-3 w-3" /> AVVIA
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <CaricaMultiCharts file={elenco.data?.multicharts ?? []} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="border-b border-border px-4 py-2 font-mono text-[11px] tracking-wide text-fg-muted">
          LOG {logId ? `· ${elenco.data?.lavori.find((l) => l.id === logId)?.nome ?? logId}` : ""}
          {log.data?.in_corso && <span className="ml-2 text-accent">in corso…</span>}
        </div>
        <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-[11px] leading-relaxed text-fg-muted">
          {logId ? (log.data?.righe.join("\n") || "nessun log: questo lavoro non è ancora partito") : "clicca una fonte per vederne il log"}
        </pre>
      </div>
    </div>
  );
}

function CaricaMultiCharts({ file }: { file: { nome: string; mb: number | null; caricato: string | null }[] }) {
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
    setStato(`caricati ${lista.length} file: ora premi AVVIA su «Barre MultiCharts»`);
    qc.invalidateQueries({ queryKey: ["raccolta"] });
    if (input.current) input.current.value = "";
  };

  return (
    <div className="mt-6 border-t border-border pt-4">
      <h2 className="mb-1 font-mono text-xs tracking-wide text-fg-muted">CSV MULTICHARTS</h2>
      <p className="mb-3 text-xs text-fg-dim">I file esportati da ExportBars sul VPS. Si caricano qui, poi «Barre MultiCharts» li porta nel datalake.</p>
      <table className="mb-3 w-full text-xs">
        <tbody>
          {file.map((f) => (
            <tr key={f.nome} className="border-t border-border">
              <td className="py-1.5 font-mono">{f.nome}</td>
              <td className="py-1.5 font-mono text-fg-muted">{f.mb === null ? "non caricato" : `${f.mb} MB`}</td>
              <td className="py-1.5 font-mono text-fg-dim">{quando(f.caricato)}</td>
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
