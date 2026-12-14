import { useEffect, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { ChartPanel } from "./components/ChartPanel";
import { TablePanel } from "./components/TablePanel";
import { TableHeader } from "./components/TableHeader";
import { WorkflowPanel } from "./components/WorkflowPanel";
import { RaccoltaPanel } from "./components/RaccoltaPanel";
import { GexPanel } from "./components/gex/GexPanel";
import { LabPanel } from "./components/lab/LabPanel";
import { SettingsPanel } from "./components/settings/SettingsPanel";
import { HomePanel } from "./components/HomePanel";
import { ContiPanel } from "./components/ContiPanel";
import { TopTabs, useDeskTab } from "./components/TopTabs";
import { useQuery } from "@tanstack/react-query";
import { api, type Layer } from "./lib/api";

export interface Selection {
  layer: Layer;
  name: string;
}

// le ultime tabelle aperte in Dati, per riprendere dalla schermata vuota
const CHIAVE_RECENTI = "dati-recenti";
const leggiRecenti = (): Selection[] => {
  try { return JSON.parse(localStorage.getItem(CHIAVE_RECENTI) ?? "[]"); } catch { return []; }
};

export function App() {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [recenti, setRecenti] = useState<Selection[]>(leggiRecenti);
  const [symbols, setSymbols] = useState<string[]>([]);
  const [tsFrom, setTsFrom] = useState<string | null>(null);
  const [tsTo, setTsTo] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [normalized, setNormalized] = useState(false);
  const [view, setView] = useState<"chart" | "workflow">("chart");
  const { tab, setTab, apps, visited } = useDeskTab();

  const schemaQuery = useQuery({
    queryKey: ["schema", selection?.layer, selection?.name],
    queryFn: () => api.schema(selection!.layer, selection!.name),
    enabled: !!selection,
  });

  const tablesQuery = useQuery({
    queryKey: ["tables", selection?.layer],
    queryFn: () => api.tables(selection!.layer),
    enabled: !!selection,
  });

  useEffect(() => {
    if (!selection) return;
    setRecenti((r) => {
      const n = [selection, ...r.filter((x) => x.layer !== selection.layer || x.name !== selection.name)].slice(0, 6);
      try { localStorage.setItem(CHIAVE_RECENTI, JSON.stringify(n)); } catch { /* storage non disponibile */ }
      return n;
    });
  }, [selection?.layer, selection?.name]);

  // Auto-select first symbol when selection changes — "all" mixes symbols
  // in series queries and produces unusable zigzag charts.
  useEffect(() => {
    if (!selection) return;
    const t = tablesQuery.data?.tables.find((x) => x.name === selection.name);
    if (t && t.symbols.length > 0) setSymbols([t.symbols[0]]);
    else setSymbols([]);
    setTsFrom(null);
    setTsTo(null);
  }, [selection?.layer, selection?.name, tablesQuery.data]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-bg text-fg">
      <TopTabs tab={tab} apps={apps} onChange={setTab} />
      {/* desks (COT, Equity) are datalake's own pages; iframes stay mounted once opened so they keep their state */}
      {apps.filter((a) => visited.has(a.key)).map((a) => (
        <iframe key={a.key} src={a.path} title={a.label}
                className={tab === a.key ? "min-h-0 w-full flex-1 border-0 bg-bg" : "hidden"} />
      ))}
      {tab === "home" && <HomePanel />}
      {tab === "conti" && <ContiPanel />}
      {tab === "raccolta" && <RaccoltaPanel />}
      {tab === "gex" && <GexPanel />}
      {tab === "lab" && <LabPanel />}
      {tab === "settings" && <SettingsPanel />}
    <div className={tab === "data" ? "flex min-h-0 flex-1 overflow-hidden" : "hidden"}>
      <Sidebar
        selection={selection}
        onSelect={(s) => { setSelection(s); setSymbols([]); }}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
      />

      <main className="flex flex-1 flex-col overflow-hidden">
        {!selection ? (
          <EmptyState recenti={recenti} onApri={(s) => { setSelection(s); setSymbols([]); }} />
        ) : (
          <>
            <TableHeader
              selection={selection}
              schema={schemaQuery.data?.schema ?? []}
              symbols={symbols}
              onSymbolsChange={setSymbols}
              tsFrom={tsFrom}
              tsTo={tsTo}
              onTsFromChange={setTsFrom}
              onTsToChange={setTsTo}
              normalized={normalized}
              onToggleNormalized={() => setNormalized((v) => !v)}
              view={view}
              onViewChange={setView}
            />
            {view === "workflow" ? (
              <div className="flex-1 min-h-0">
                <WorkflowPanel
                  onSelect={(s) => {
                    setSelection(s);
                    setView("chart");
                  }}
                />
              </div>
            ) : (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 min-h-0 border-b border-border">
                  <ChartPanel
                    selection={selection}
                    schema={schemaQuery.data?.schema ?? []}
                    symbols={symbols}
                    tsFrom={tsFrom}
                    tsTo={tsTo}
                    normalized={normalized}
                  />
                </div>
                <div className="h-[40%] min-h-0">
                  <TablePanel
                    selection={selection}
                    schema={schemaQuery.data?.schema ?? []}
                    symbols={symbols}
                    tsFrom={tsFrom}
                    tsTo={tsTo}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
    </div>
  );
}

function EmptyState({ recenti, onApri }: { recenti: Selection[]; onApri: (s: Selection) => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <div>
        <h1 className="text-base font-semibold text-fg">Scegli una tabella a sinistra{recenti.length ? ", o riprendi da qui" : ""}</h1>
        <p className="mt-1 text-xs text-fg-muted">bronze: dati grezzi · silver: puliti · gold: pronti all'uso</p>
      </div>
      {recenti.length > 0 && (
        <ul aria-label="Tabelle recenti" className="flex max-w-2xl flex-wrap justify-center gap-2">
          {recenti.map((r) => (
            <li key={`${r.layer}/${r.name}`}>
              <button onClick={() => onApri(r)}
                className="h-10 rounded border border-border-strong px-3 font-mono text-xs text-fg transition-colors hover:border-accent hover:text-accent">
                <span className="text-fg-muted">{r.layer} · </span>{r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
