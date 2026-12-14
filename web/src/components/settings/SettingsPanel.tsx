// Settings (l'ingranaggio in alto a destra, 05/12/2026): le utility del desk, una sezione ciascuna. Per ora l'export
// del database del Lab (backtest-engine/lab/esporta_db.py): pg_dump di tutto Postgres, a mano.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, quando } from "@/lib/lab";
import { Avvisi, Bottone, Pannello, Tabella } from "../gex/ui";

const mb = (b: number) => `${(b / 1024 / 1024).toLocaleString("it-IT", { maximumFractionDigits: 0 })} MB`;

function ExportDatabase() {
  const qc = useQueryClient();
  const st = useQuery({ queryKey: ["lab-db-export"], queryFn: lab.dbExport, retry: 1 });
  const m = useMutation({ mutationFn: lab.esportaDb, onSettled: () => qc.invalidateQueries({ queryKey: ["lab-db-export"] }) });
  const d = st.data;
  const ultimo = d?.export[0];
  return (
    <Pannello titolo="DATABASE DEL LAB · EXPORT">
      <div className="space-y-3 text-xs">
        <p className="text-fg-muted">
          Una copia di tutto il database del Lab (strategie, SPEC, codice, report, verdetti, conti, catene), in un file
          <span className="font-mono"> .dump</span> da ripristinare con <span className="font-mono">pg_restore</span> (come: README del Lab,
          "L'export del database"). Fuori resta solo la cache delle barre, che si riscarica dal datalake. Ci vuole circa
          mezzo minuto.
        </p>
        <Avvisi testi={[st.isError ? `Il Lab non risponde: ${(st.error as Error).message}` : null,
                        m.isError ? `Export fallito: ${(m.error as Error).message}` : null]} />
        {d && (
          <div className="flex flex-wrap items-center gap-3">
            {d.montata ? (
              <Bottone primo onClick={() => m.mutate()} disabled={m.isPending}>
                {m.isPending ? "Esporto…" : "Esporta ora"}
              </Bottone>
            ) : (
              <a href={lab.dbExportScarica} className="rounded bg-accent px-3 py-1 font-mono text-[11px] tracking-wide text-bg hover:bg-accent-hover">
                SCARICA UN EXPORT ↓
              </a>
            )}
            <span className="text-fg-muted">
              {d.montata ? <>nella cartella del Mac <span className="font-mono text-fg">~/Documents/trading-lab-backup</span></>
                : "nessuna cartella montata: il file si scarica dal browser"}
            </span>
            {m.data && <span className="text-green-400">fatto: {m.data.nome}, {mb(m.data.byte)}, {m.data.tabelle} tabelle</span>}
          </div>
        )}
        {d?.montata && (
          <p className={ultimo ? "text-fg-muted" : "text-amber-400"}>
            {ultimo ? `Ultimo export: ${quando(ultimo.il)}.` : "Nessun export ancora."}
          </p>
        )}
        {!!d?.export.length && (
          <Tabella testa={["FILE", "QUANDO", "PESO", ""]}>
            {d.export.map((x) => (
              <tr key={x.nome}>
                <td className="font-mono text-fg">{x.nome}</td>
                <td className="text-fg-muted">{quando(x.il)}</td>
                <td className="text-right font-mono">{mb(x.byte)}</td>
                <td><a href={lab.dbExportFile(x.nome)} className="text-accent hover:underline">scarica</a></td>
              </tr>
            ))}
          </Tabella>
        )}
      </div>
    </Pannello>
  );
}

export function SettingsPanel() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[1280px] space-y-4 p-4">
        <h2 className="font-mono text-sm tracking-wide text-fg">STRUMENTI</h2>
        <ExportDatabase />
      </div>
    </div>
  );
}
