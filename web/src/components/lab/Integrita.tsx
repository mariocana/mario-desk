// Le catene di hash del Lab (eventi e impostazioni), ricontrollate dal raw: /api/verifica.
import { useQuery } from "@tanstack/react-query";
import { lab } from "@/lib/lab";
import { Avvisi, Nota, Pannello, Stato, Tabella, Spiegazione } from "../gex/ui";

export function Integrita() {
  const q = useQuery({ queryKey: ["lab-verifica"], queryFn: lab.verifica });
  const d = q.data;
  const riga = (nome: string, n: number, ok: boolean, err: string | null) => (
    <tr key={nome}>
      <td className="font-mono">{nome}</td><td className="font-mono">{n}</td>
      <td>{ok ? <Stato tono="ok">integra</Stato> : <Stato tono="problema">ROTTA</Stato>}</td>
      <td className="text-fg-muted">{err ?? ""}</td>
    </tr>
  );
  return (
    <div className="space-y-4">
      <Avvisi testi={[q.isError ? (q.error as Error).message : null]} />
      {d && (
        <>
          <Pannello titolo="CATENE DEGLI EVENTI">
            <Tabella testa={["CATENA", "VOCI", "", ""]}>{d.catene.map((c) => riga(c.catena, c.voci, c.ok, c.errore))}</Tabella>
            <Spiegazione>registro: le idee vere, che contano nel k. prova: le prove a secco dell'impianto. Ogni voce porta l'hash di
              quella prima; la verifica rifà i conti da ogni voce scritta, quindi vede una modifica anche a trigger spenti.</Spiegazione>
          </Pannello>
          <Pannello titolo="IMPOSTAZIONI">
            <Tabella testa={["TIPO", "VERSIONI", "", ""]}>{d.impostazioni.map((c) => riga(c.tipo, c.versioni, c.ok, c.errore))}</Tabella>
          </Pannello>
        </>
      )}
    </div>
  );
}
