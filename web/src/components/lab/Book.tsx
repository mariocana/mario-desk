// Il book in vigore sulla prop (impostazione `book` del Lab, versionata): quali versioni ci girano e quanti micro.
// Sta nel tab Prop; si cambia da lì (metti / togli, con il blocco morbido) o in Impostazioni; da qui si manda al
// simulatore così com'è.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, quando } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Bottone, Dati, Nota, Pannello, Tabella, ApriRiga } from "../gex/ui";
import { Verdetti } from "./Strategie";

const f2 = (x: number | null | undefined) => (x == null ? "—" : x.toLocaleString("it-IT", { maximumFractionDigits: 2 }));

export function BookVista({ apri, simulatore, impostazioni }: { apri: (slug: string) => void; simulatore: (id: number) => void; impostazioni: () => void }) {
  const qc = useQueryClient();
  const b = useQuery({ queryKey: ["lab-imp", "book", undefined], queryFn: () => lab.book(), retry: false });
  const el = useQuery({ queryKey: ["lab-strategie"], queryFn: lab.strategie });
  const per = Object.fromEntries((el.data?.strategie ?? []).map((s) => [s.slug, s]));
  const corpo = b.data?.corpo;
  const simula = useMutation({
    mutationFn: () => lab.simula({
      strategie: corpo!.strategie.map((x) => ({ slug: x.slug })), micro: [corpo!.strategie.map((x) => x.micro)],
      prop: [corpo!.prop], titolo: `book v${b.data!.versione}`,
    }),
    onSuccess: (d) => { ["lab-sim", "lab-dest"].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); simulatore(d.id); },
  });
  if (b.isError) {
    return <Pannello titolo="BOOK"><Nota>Nessun book nel Lab: si salva in Impostazioni → Book della prop ({(b.error as Error).message}).</Nota></Pannello>;
  }
  if (!corpo) return null;
  const uccise = corpo.strategie.filter((x) => per[x.slug]?.uccisa);
  return (
    <div className="space-y-4">
      <Dati voci={[
        [corpo.prop, "prop"], [`v${b.data!.versione}`, "versione del book"], [corpo.deciso_il, "deciso il"],
        [corpo.attivo_dal ?? "—", "attivo dal"], [`${corpo.strategie.reduce((a, x) => a + x.micro, 0)} micro`, "in tutto"],
        [`${b.data!.autore} · ${quando(b.data!.creata_il)}`, "salvato"],
      ]} />
      <Avvisi tono="attenzione" testi={[uccise.length ? `Nel book ma uccise: ${uccise.map((x) => x.slug).join(", ")}.` : null]} />
      <Avvisi testi={[simula.isError ? (simula.error as Error).message : null]} />
      <Pannello titolo={<span>LE VERSIONI NEL BOOK <span className="text-fg-dim">· {b.data!.nota}</span></span>}>
        <Tabella testa={["STRATEGIA · VERSIONE", "MICRO", "PASSO", "GRAFICO", "OOS: N", "PF", "t", "COSTRUZIONE"]}>
          {corpo.strategie.map((x) => {
            const s = per[x.slug];
            const o = s?.numeri?.oos;
            return (
              <tr key={x.slug} onClick={() => apri(x.slug)} className="cursor-pointer hover:bg-bg-elevated">
                <td>
                  <ApriRiga className="font-mono text-fg">{s ? <>{s.versione.strategia_titolo} <span className="text-accent">· {s.versione.nome}</span></> : x.slug}</ApriRiga>
                  <div className="text-[11px] text-fg-muted">{x.slug}</div>
                  {x.deroga && <div className="text-[11px] text-amber-300">entrata con deroga: {x.deroga}</div>}
                </td>
                <td className="text-right font-mono text-base">{x.micro}</td>
                <td className={cn("font-mono", s?.uccisa ? "text-red-400" : "text-fg-muted")}>{s ? (s.uccisa ? "uccisa" : s.passo) : "—"}</td>
                <td className="text-[11px] text-fg-muted">
                  {s ? [s.versione.grafico.simbolo, s.versione.grafico.timeframe, s.versione.grafico.sessione, s.versione.grafico.fuso].filter(Boolean).join(" · ") : "—"}
                </td>
                <td className="text-right font-mono">{o?.n ?? "—"}</td>
                <td className="text-right font-mono">{f2(o?.pf)}</td>
                <td className="text-right font-mono">{f2(o?.t)}</td>
                <td>{s && <Verdetti s={s} />}</td>
              </tr>
            );
          })}
        </Tabella>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Bottone primo disabled={simula.isPending} onClick={() => simula.mutate()}>Simula il book</Bottone>
          <Bottone onClick={impostazioni}>Il book in Impostazioni (versioni, JSON)</Bottone>
          <Nota>La simulazione usa l'OOS rappresentativo di ogni versione, con questi micro, sulla prop del book.</Nota>
        </div>
      </Pannello>
    </div>
  );
}
