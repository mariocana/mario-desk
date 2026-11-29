// Storico: gli ultimi scatti salvati, in prezzi ES. Dati: GET /gex/api/storico
import { useQuery } from "@tanstack/react-query";
import { gex, num } from "@/lib/gex";
import { Avvisi, N, Nota, Pannello, Tabella } from "./ui";

const TESTA: Record<string, string> = {
  indice: "INDICE", scatto_roma: "SCATTO (ROMA)", scadenza: "SCADENZA", tipo: "TIPO", regime: "REGIME", offset: "OFFSET",
  flip: "FLIP", gamma_max: "GAMMA MAX", c1: "C1", c3: "C3", p1: "P1", p3: "P3",
};

export function Storico() {
  const q = useQuery({ queryKey: ["gex-storico"], queryFn: gex.storico });
  if (q.isError) return <Avvisi testi={[`cboe-gex non risponde: ${(q.error as Error).message}`]} />;
  if (!q.data) return <div className="text-xs text-fg-muted">carico…</div>;
  const { colonne, righe } = q.data;
  return (
    <Pannello titolo="ULTIMI SCATTI (PREZZI ES)">
      <Tabella testa={colonne.map((c) => TESTA[c] ?? c)}>
        {righe.map((r, i) => (
          <tr key={i}>
            {colonne.map((c) => typeof r[c] === "number" ? <N key={c}>{num(r[c] as number)}</N> : <td key={c} className="whitespace-nowrap">{r[c] ?? ""}</td>)}
          </tr>
        ))}
      </Tabella>
      <Nota>
        <a className="text-accent hover:underline" href="/gex/storico.csv">Scarica tutti i livelli in CSV</a>
        {" · "}
        <a className="text-accent hover:underline" href="/gex/gex.db">Scarica il database completo</a>
      </Nota>
    </Pannello>
  );
}
