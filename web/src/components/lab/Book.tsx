// Il book di una prop (impostazione `book` del Lab, una catena di versioni per prop dal 17/12/2026): quali versioni ci
// girano e quanti micro, con il t dell'IS e dell'OOS di ognuna (in rosso se sotto la soglia della destinazione prop del
// perimetro in vigore: t_min per l'IS, oos_t_min per l'OOS, lette dal Lab). Si cambia da qui, senza prove né deroghe:
// una versione nuova del book della prop con una nota; per le prop senza book si crea il primo.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lab, type Book, type VistaBook, type VoceVistaBook } from "@/lib/lab";
import { cn } from "@/lib/cn";
import { Avvisi, Bottone, Nota, Pannello, Tabella, ApriRiga } from "../gex/ui";
import { Verdetti } from "./Strategie";

const f2 = (x: number | null | undefined) => (x == null ? "—" : x.toLocaleString("it-IT", { maximumFractionDigits: 2 }));
const input = "rounded border border-border bg-bg px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none";
const oggi = () => new Date().toISOString().slice(0, 10);

// il t di una misura, rosso se sotto la soglia (la soglia sta nel perimetro: null = nessuna soglia, mai rosso)
function T({ t, n, sotto, soglia, nota, chi }: { t: number | null; n: number | null; sotto: boolean | null; soglia: number | null; nota: string | null; chi: string }) {
  const titolo = t == null ? `${chi}: ${nota ?? "non misurabile"}`
    : `${chi}: t ${f2(t)} su ${n ?? "?"} trade, con lo slippage del perimetro · soglia ${soglia == null ? "nessuna" : `t ≥ ${soglia}`}`;
  return <span title={titolo} className={cn("font-mono", sotto ? "font-semibold text-red-400" : "")}>{f2(t)}</span>;
}

export function BookVista({ prop, apri, simulatore, impostazioni }: {
  prop: string; apri: (slug: string) => void; simulatore: (id: number) => void; impostazioni: () => void;
}) {
  const qc = useQueryClient();
  const v = useQuery({ queryKey: ["lab-book", prop], queryFn: () => lab.bookProp(prop), retry: false });
  const el = useQuery({ queryKey: ["lab-strategie"], queryFn: lab.strategie });
  const per = Object.fromEntries((el.data?.strategie ?? []).map((s) => [s.slug, s]));
  const [modifica, setModifica] = useState(false);
  const x = v.data;
  const simula = useMutation({
    mutationFn: () => lab.simula({
      strategie: x!.corpo!.strategie.map((s) => ({ slug: s.slug })), micro: [x!.corpo!.strategie.map((s) => s.micro)],
      prop: [x!.prop], titolo: `book ${x!.prop} v${x!.versione}`,
    }),
    onSuccess: (d) => { ["lab-sim"].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); simulatore(d.id); },
  });
  if (v.isError) return <Pannello titolo="BOOK"><Nota>{(v.error as Error).message}</Nota></Pannello>;
  if (!x) return null;
  const corpo = x.corpo;
  const uccise = (corpo?.strategie ?? []).filter((s) => per[s.slug]?.uccisa);
  const soglie = x.soglie;
  return (
    <div className="space-y-4">
      <p className="text-xs text-fg-muted">
        {x.nome} · <span className="font-mono">{x.prop}</span> · {corpo ? <>book v{x.versione} · deciso il {corpo.deciso_il}{corpo.attivo_dal ? ` · attivo dal ${corpo.attivo_dal}` : ""}</> : "nessun book"}
        {" "}· soglie del perimetro{x.perimetro_versione ? ` v${x.perimetro_versione}` : ""}: t IS {soglie.t_min == null ? "—" : `≥ ${soglie.t_min}`}, t OOS {soglie.oos_t_min == null ? "—" : `≥ ${soglie.oos_t_min}`} (in rosso se sotto)
      </p>
      <Avvisi tono="attenzione" testi={[uccise.length ? `Nel book ma uccise: ${uccise.map((s) => s.slug).join(", ")}.` : null]} />
      <Avvisi testi={[simula.isError ? (simula.error as Error).message : null]} />
      {!corpo && !modifica && (
        <Pannello titolo="NESSUN BOOK">
          <Nota>{x.nome} non ha un book: si crea solo per le prop che scegli tu. Il primo book è la versione 1.</Nota>
          <Bottone primo onClick={() => setModifica(true)}>Crea il book di {x.nome}</Bottone>
        </Pannello>
      )}
      {(corpo || modifica) && !modifica && corpo && (
        <Pannello>
          <Tabella testa={["STRATEGIA · VERSIONE", "MICRO", "t IS", "t OOS", "PASSO", "GRAFICO", "OOS: N", "PF", "COSTRUZIONE"]}>
            {x.strategie.map((s: VoceVistaBook) => {
              const st = per[s.slug];
              const o = st?.numeri?.oos;
              return (
                <tr key={s.slug} onClick={() => apri(s.slug)} className="cursor-pointer hover:bg-bg-elevated">
                  <td>
                    <ApriRiga className="font-mono text-fg">{st ? <>{st.versione.strategia_titolo} <span className="text-accent">· {st.versione.nome}</span></> : s.slug}</ApriRiga>
                    <div className="text-[11px] text-fg-muted">{s.slug}</div>
                  </td>
                  <td className="text-right font-mono text-base">{s.micro}</td>
                  <td className="text-right"><T t={s.t_is} n={s.trade_is} sotto={s.sotto_is} soglia={soglie.t_min} nota={s.nota_is} chi="IS" /></td>
                  <td className="text-right"><T t={s.t_oos} n={s.trade_oos} sotto={s.sotto_oos} soglia={soglie.oos_t_min} nota={s.nota_oos} chi="OOS" /></td>
                  <td className={cn("font-mono", st?.uccisa ? "text-red-400" : "text-fg-muted")}>{st ? (st.uccisa ? "uccisa" : st.passo) : "—"}</td>
                  <td className="text-[11px] text-fg-muted">
                    {st ? [st.versione.grafico.simbolo, st.versione.grafico.timeframe, st.versione.grafico.sessione, st.versione.grafico.fuso].filter(Boolean).join(" · ") : "—"}
                  </td>
                  <td className="text-right font-mono">{o?.n ?? "—"}</td>
                  <td className="text-right font-mono">{f2(o?.pf)}</td>
                  <td>{st && <Verdetti s={st} />}</td>
                </tr>
              );
            })}
          </Tabella>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Bottone primo onClick={() => setModifica(true)}>Modifica il book</Bottone>
            <Bottone disabled={simula.isPending} onClick={() => simula.mutate()}>Simula il book</Bottone>
            <Bottone onClick={impostazioni}>Il book in Impostazioni (versioni, JSON)</Bottone>
          </div>
        </Pannello>
      )}
      {modifica && <Modifica x={x} chiudi={() => setModifica(false)} fatto={() => {
        setModifica(false);
        ["lab-book", "lab-libri", "lab-imp", "lab-imp-storia", "lab-dal-vivo"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      }} />}
    </div>
  );
}

// Le voci del book si cambiano tutte insieme (micro, aggiunte, tolte) e si salva una versione sola, con una nota.
function Modifica({ x, chiudi, fatto }: { x: VistaBook; chiudi: () => void; fatto: () => void }) {
  const el = useQuery({ queryKey: ["lab-strategie"], queryFn: lab.strategie });
  const [voci, setVoci] = useState<{ slug: string; micro: string }[]>((x.corpo?.strategie ?? []).map((s) => ({ slug: s.slug, micro: String(s.micro) })));
  const [nuova, setNuova] = useState("");
  const [microNuova, setMicroNuova] = useState("1");
  const [nota, setNota] = useState("");
  const num = (t: string) => Number(t.replace(",", "."));
  const scelte = (el.data?.strategie ?? []).filter((s) => !s.uccisa && !voci.some((v) => v.slug === s.slug))
    .sort((a, b) => a.slug.localeCompare(b.slug));
  const salva = useMutation({
    mutationFn: () => {
      // la versione nuova è di oggi: chi è già dentro mantiene la sua data d'ingresso, chi entra parte da oggi
      const corpo: Book = { prop: x.prop, deciso_il: oggi(), attivo_dal: null, strategie: voci.map((v) => ({ slug: v.slug, micro: num(v.micro) })) };
      return lab.salvaImpostazione("book", corpo, nota, x.versione ?? 0);
    },
    onSuccess: fatto,
  });
  const ok = voci.length > 0 && voci.every((v) => num(v.micro) > 0) && !!nota.trim();
  return (
    <Pannello titolo={x.corpo ? `MODIFICA IL BOOK · diventa v${(x.versione ?? 0) + 1}` : `CREA IL BOOK DI ${x.nome.toUpperCase()} · v1`}>
      <Nota>Nessuna prova d'ingresso né deroga: il book si cambia come decidi. Chi è già dentro mantiene la data d'ingresso, chi entra parte da oggi.</Nota>
      <Tabella testa={["VERSIONE", "MICRO", ""]}>
        {voci.map((v) => (
          <tr key={v.slug}>
            <td className="font-mono text-fg">{v.slug}</td>
            <td><input value={v.micro} onChange={(e) => setVoci(voci.map((y) => (y.slug === v.slug ? { ...y, micro: e.target.value } : y)))} className={cn(input, "w-20")} /></td>
            <td className="text-right"><Bottone onClick={() => setVoci(voci.filter((y) => y.slug !== v.slug))}>Togli</Bottone></td>
          </tr>
        ))}
        <tr>
          <td>
            <select value={nuova} onChange={(e) => setNuova(e.target.value)} className={cn(input, "w-72")}>
              <option value="">aggiungi una versione…</option>
              {scelte.map((s) => <option key={s.slug} value={s.slug}>{s.slug}{s.passo !== "oos" ? ` · passo ${s.passo}` : ""}</option>)}
            </select>
          </td>
          <td><input value={microNuova} onChange={(e) => setMicroNuova(e.target.value)} className={cn(input, "w-20")} /></td>
          <td className="text-right">
            <Bottone disabled={!nuova || !(num(microNuova) > 0)} onClick={() => { setVoci([...voci, { slug: nuova, micro: microNuova }]); setNuova(""); }}>Aggiungi</Bottone>
          </td>
        </tr>
      </Tabella>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex min-w-72 flex-1 flex-col gap-1 text-[11px] text-fg-muted">nota (la nota della versione nuova del book)
          <input value={nota} onChange={(e) => setNota(e.target.value)} className={input} />
        </label>
        <Bottone primo disabled={!ok || salva.isPending} onClick={() => salva.mutate()}>{salva.isPending ? "…" : "Salva"}</Bottone>
        <Bottone onClick={chiudi} disabled={salva.isPending}>Annulla</Bottone>
      </div>
      <Avvisi testi={[voci.length === 0 ? "Un book vuoto non si salva." : null, salva.isError ? (salva.error as Error).message : null]} />
    </Pannello>
  );
}
