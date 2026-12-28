// Settings (l'ingranaggio in alto a destra, 05/12/2026): le utility del desk, una sezione ciascuna. Per ora l'export
// del database del Lab (backtest-engine/lab/esporta_db.py): pg_dump di tutto Postgres, a mano dal bottone e in
// automatico ogni 24 ore.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, quando } from "@/lib/lab";
import { Avvisi, Bottone, Pannello, Tabella } from "../gex/ui";

// il backup automatico (lab/esporta_db.py, stato_automatico): c'è solo se il Lab ha la sua cartella
type Automatico = {
  dove: string; montata: boolean; avvisi: string[];
  ultimo: { nome: string; il: string; byte: number | null } | null;
  tentativo: { il: string; ok: boolean; motivo: string | null } | null;
};

function BackupAutomatico({ a }: { a: Automatico }) {
  const t = a.tentativo;
  return (
    <div className="space-y-2 border-t border-border pt-3">
      <h3 className="font-mono text-[11px] tracking-wide text-fg">BACKUP AUTOMATICO</h3>
      <p className="text-fg-muted">
        Ogni 24 ore, appena il Lab è acceso e senza run o simulazioni in corso. Tiene 7 giornalieri e 4 settimanali.
      </p>
      <Avvisi testi={a.avvisi} />
      <p className="text-fg-muted">
        Ultimo riuscito:{" "}
        <span className="text-fg">{a.ultimo ? `${quando(a.ultimo.il)}${a.ultimo.byte ? `, ${mb(a.ultimo.byte)}` : ""}` : "nessuno"}</span>
        {t && <> · ultimo tentativo {quando(t.il)}: <span className={t.ok ? "text-green-400" : "text-amber-400"}>{t.ok ? "riuscito" : "fallito"}</span></>}
        {t?.ok && t.motivo && <span className="text-amber-400"> ({t.motivo})</span>}
      </p>
      <p className="text-fg-muted">
        Sta in <span className="font-mono text-fg">{a.dove}</span>
        {a.ultimo && <>, file <span className="font-mono">{a.ultimo.nome}</span></>}. Il caricamento nel cloud lo fa macOS: il Lab non lo vede.
      </p>
    </div>
  );
}

const mb = (b: number) => `${(b / 1024 / 1024).toLocaleString("it-IT", { maximumFractionDigits: 0 })} MB`;

function ExportDatabase() {
  const qc = useQueryClient();
  const st = useQuery({ queryKey: ["lab-db-export"], queryFn: lab.dbExport, retry: 1 });
  const m = useMutation({ mutationFn: lab.esportaDb, onSettled: () => qc.invalidateQueries({ queryKey: ["lab-db-export"] }) });
  const d = st.data as (NonNullable<typeof st.data> & { automatico?: Automatico }) | undefined;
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
        {d?.automatico && <BackupAutomatico a={d.automatico} />}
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
