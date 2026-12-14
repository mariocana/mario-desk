// Top-level tabs of Mario Desk: the ones drawn here (Dati, Raccolta, GEX, Lab) and the desks datalake
// mounts as pages (GET /api/apps: COT, Equity, shown in iframes). Settings (the gear at the top right) is a page
// too, without a tab of its own: the desk's utilities, starting with the database export.
// The active tab lives in the URL hash.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Wrench } from "lucide-react";
import { api, type DeskApp } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Spie } from "./Spie";

// tabs drawn by this app itself
// (GEX draws cboe-gex's JSON API, through mario-desk's proxy at /gex/api: present even when datalake is down)
const NATIVE = [{ key: "home", label: "Home" }, { key: "data", label: "Dati" }, { key: "raccolta", label: "Raccolta" }, { key: "gex", label: "GEX" },
                { key: "lab", label: "Lab" }, { key: "conti", label: "Conti" }];

// "#gex/live" -> tab "gex" (the part after the slash is the tab's own view)
// pages reached from elsewhere than the tab row (the gear)
const HIDDEN = ["settings"];

// senza hash si apre la Home (#oggi era il suo nome di prima)
const fromHash = () => {
  const t = window.location.hash.replace(/^#/, "").split("/")[0];
  return !t || t === "oggi" ? "home" : t;
};

export function useDeskTab() {
  const [tab, setTabState] = useState<string>(fromHash);
  const [visited, setVisited] = useState<Set<string>>(() => new Set([fromHash()]));
  const appsQuery = useQuery({ queryKey: ["apps"], queryFn: api.apps, staleTime: Infinity });
  const apps = appsQuery.data?.apps ?? [];

  const setTab = (t: string) => {
    setTabState(t);
    setVisited((v) => (v.has(t) ? v : new Set(v).add(t)));
    if (fromHash() !== t) window.history.replaceState(null, "", t === "home" ? window.location.pathname : `#${t}`);
  };
  useEffect(() => {
    const onHash = () => setTab(fromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  // a hash for a desk that is not mounted falls back to Home
  useEffect(() => {
    if ((appsQuery.isSuccess || appsQuery.isError) && !NATIVE.some((n) => n.key === tab) && !HIDDEN.includes(tab) && !apps.some((a) => a.key === tab)) setTab("home");
  }, [appsQuery.isSuccess, appsQuery.isError, tab]);
  return { tab, setTab, apps, visited };
}

// in gruppi, separati da una linea: Home; il Lab e i Conti; i mercati (GEX e le pagine del datalake, COT ed Equity); i dati
const nativa = (k: string) => NATIVE.find((n) => n.key === k)!;

export function TopTabs({ tab, apps, onChange }: { tab: string; apps: DeskApp[]; onChange: (t: string) => void }) {
  const gruppi = [[nativa("home")], [nativa("lab"), nativa("conti")], [nativa("gex"), ...apps], [nativa("data"), nativa("raccolta")]];
  return (
    <nav aria-label="Schede" className="flex shrink-0 flex-wrap items-center gap-1 border-b border-border bg-bg-panel px-3 py-1">
      <span aria-hidden className="mr-2 flex h-6 w-6 items-center justify-center rounded bg-accent font-mono text-[10px] font-bold text-bg">MD</span>
      <span className="mr-3 font-mono text-xs font-semibold tracking-wide">MARIO DESK</span>
      {gruppi.map((g, i) => (
        <div key={i} className="flex items-center gap-1">
          {i > 0 && <span aria-hidden className="mx-1.5 h-5 w-px bg-border-strong" />}
          {g.map((t) => (
            <button
              key={t.key}
              onClick={() => onChange(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn(
                "rounded px-3 py-2 font-mono text-[13px] leading-none transition-colors",
                tab === t.key ? "bg-accent/10 text-accent" : "text-fg-muted hover:bg-bg-elevated hover:text-fg",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      ))}
      <Spie onApri={onChange} />
      <button onClick={() => onChange("settings")} aria-current={tab === "settings" ? "page" : undefined}
        className={cn("ml-3 flex items-center gap-1.5 rounded border border-border-strong px-2.5 py-1 font-mono text-xs transition-colors",
          tab === "settings" ? "border-accent bg-accent text-bg" : "text-fg-muted hover:bg-bg-elevated hover:text-fg")}>
        <Wrench aria-hidden className="h-3.5 w-3.5" />
        Strumenti
      </button>
    </nav>
  );
}
