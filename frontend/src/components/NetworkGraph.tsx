"use client";
import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Search, ZoomIn, ZoomOut } from "lucide-react";
import { useAccounts, useGraph, useReasonCodes } from "@/lib/hooks";
import { riskColors, riskLevel } from "@/lib/utils/colors";
import { State } from "@/components/ui";
import AccountDrawer from "@/components/AccountDrawer";
import type { Account } from "@/types";
import { useUI } from "@/store/ui";

export default function NetworkGraph() {
  const router = useRouter();
  const pathname = usePathname();
  const g = useGraph();
  const a = useAccounts();
  const r = useReasonCodes();
  const searchParams = useSearchParams();
  const ref = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);

  const [layout, L] = useState("cose");
  const [min, M] = useState(Number(searchParams.get("min") ?? 0));
  const [bank, B] = useState(searchParams.get("bank") ?? "all");
  const [pattern, P] = useState(searchParams.get("cluster") ?? "all");
  const [query, Q] = useState("");
  const [showTruth, ST] = useState(false);
  const [selected, Sel] = useState<Account | null>(null);

  const descriptions = Object.fromEntries((r.data ?? []).map((x) => [x.code, x.description]));

  useEffect(() => {
    if (a.isLoading || g.isLoading) return;
    useUI.getState().setBank(bank);
    useUI.getState().setPattern(pattern);
    useUI.getState().setMinScore(min);
    useUI.getState().setSelectedAccount(selected?.id ?? null);
    const params = new URLSearchParams();
    if (bank !== "all") params.set("bank", bank);
    if (pattern !== "all") params.set("cluster", pattern);
    if (min > 0) params.set("min", String(min));
    if (selected?.id) params.set("account", selected.id);
    router.replace(pathname + (params.toString() ? "?" + params.toString() : ""), {
      scroll: false,
    });
  }, [bank, pattern, min, selected?.id, a.isLoading, g.isLoading, pathname, router]);

  const accountMap = useMemo(() => new Map((a.data ?? []).map((x) => [x.id, x])), [a.data]);
  const accountMapRef = useRef(accountMap);
  accountMapRef.current = accountMap;

  useEffect(() => {
    const id = searchParams.get("account");
    if (id) {
      const account = accountMap.get(id);
      if (account) Sel(account);
    }
  }, [accountMap, searchParams]);

  const visible = useMemo(
    () =>
      (g.data?.nodes ?? []).filter(
        (n) =>
          n.risk_score >= min &&
          (bank === "all" || bank === n.bank) &&
          (pattern === "all" || n.cluster_id === pattern) &&
          (!showTruth || n.label === 1),
      ),
    [g.data, min, bank, pattern, showTruth],
  );
  const visibleIds = useMemo(() => new Set(visible.map((n) => n.id)), [visible]);

  const update = useCallback(() => {
    const instance = cy.current;
    if (!instance || instance.destroyed()) return;
    instance.batch(() => {
      for (const n of g.data?.nodes ?? []) {
        const el = instance.getElementById(n.id);
        if (!el.empty()) el.style("display", visibleIds.has(n.id) ? "element" : "none");
      }
      for (const e of g.data?.edges ?? []) {
        const el = instance.getElementById(`${e.source}-${e.target}`);
        if (!el.empty()) {
          el.style("display", visibleIds.has(e.source) && visibleIds.has(e.target) ? "element" : "none");
        }
      }
    });
  }, [g.data, visibleIds]);

  useEffect(() => {
    if (!ref.current || !g.data) return;

    const nodes: ElementDefinition[] = g.data.nodes.map((n) => ({
      data: {
        id: n.id,
        bank: n.bank,
        risk: n.risk_score,
        color: riskColors[riskLevel(n.risk_score)],
        cluster: n.cluster_id ?? "",
        hub: n.is_legit_hub,
        truth: n.label === 1,
        degree: (accountMapRef.current.get(n.id)?.in_degree ?? 0) + (accountMapRef.current.get(n.id)?.out_degree ?? 0),
      },
    }));
    const edges: ElementDefinition[] = g.data.edges.map((e) => ({
      data: {
        id: `${e.source}-${e.target}`,
        source: e.source,
        target: e.target,
        amount: e.amount,
      },
    }));

    const instance = cytoscape({
      container: ref.current,
      elements: [...nodes, ...edges],
      style: [
        {
          selector: "node",
          style: {
            "background-color": "data(color)",
            width: "mapData(degree, 0, 20, 9, 32)",
            height: "mapData(degree, 0, 20, 9, 32)",
            label: "data(id)",
            "font-size": 8,
            color: "#667085",
            "text-valign": "bottom",
            "text-margin-y": 4,
            "border-width": 2,
            "border-color": "#fff",
          },
        },
        {
          selector: "node[?hub]",
          style: { shape: "diamond", "border-width": 3, "border-color": "#5b5ce2" },
        },
        {
          selector: "node[?truth]",
          style: { "border-width": 3, "border-color": "#141727" },
        },
        {
          selector: "edge",
          style: {
            width: 1,
            "line-color": "#c9cfdb",
            "target-arrow-color": "#c9cfdb",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
            "arrow-scale": 0.6,
            opacity: 0.7,
          },
        },
        {
          selector: ":selected",
          style: { "border-width": 4, "border-color": "#5b5ce2" },
        },
      ],
      layout: { name: "cose", animate: false, idealEdgeLength: 55, nodeRepulsion: 4000 },
    });

    instance.on("tap", "node", (event) => {
      if (instance.destroyed()) return;
      const account = accountMapRef.current.get(event.target.id());
      if (account) {
        Sel(account);
        useUI.getState().setSelectedAccount(account.id);
      }
    });

    cy.current = instance;

    return () => {
      cy.current = null;
      if (!instance.destroyed()) {
        instance.destroy();
      }
    };
  }, [g.data]);

  useEffect(() => {
    const timer = setTimeout(update, 120);
    return () => clearTimeout(timer);
  }, [update]);

  useEffect(() => {
    const t = setTimeout(() => {
      const instance = cy.current;
      if (query && instance && !instance.destroyed()) {
        const found = instance.getElementById(query);
        if (!found.empty()) {
          instance.elements().unselect();
          found.select();
          instance.animate({ center: { eles: found }, zoom: 1.4, duration: 250 });
        }
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const instance = cy.current;
    if (instance && !instance.destroyed()) {
      instance.layout({ name: layout }).run();
    }
  }, [layout]);

  if (g.isLoading || a.isLoading) {
    return <div className="skeleton" style={{ height: 570 }} />;
  }
  if (g.error) {
    return <State error={(g.error as Error).message} onRetry={() => g.refetch()} />;
  }

  return (
    <>
      <div className="graph-layout">
        <section className="graph-canvas">
          <div className="graph-controls">
            <label className="search-box">
              <Search size={14} />
              <input className="input" placeholder="Account ID" value={query} onChange={(e) => Q(e.target.value)} />
            </label>
            <select className="select" value={layout} onChange={(e) => L(e.target.value)} aria-label="Graph layout">
              <option value="cose">Force</option>
              <option value="concentric">Concentric</option>
              <option value="breadthfirst">Breadth first</option>
            </select>
            <select className="select" value={bank} onChange={(e) => B(e.target.value)} aria-label="Filter by bank">
              <option value="all">All banks</option>
              {[...new Set((g.data?.nodes ?? []).map((n) => n.bank))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select
              className="select"
              value={pattern}
              onChange={(e) => P(e.target.value)}
              aria-label="Filter by cluster"
            >
              <option value="all">All clusters</option>
              {[...new Set((g.data?.nodes ?? []).map((n) => n.cluster_id).filter(Boolean))].map((x) => (
                <option key={x!} value={x!}>
                  {x}
                </option>
              ))}
            </select>
            <span className="toggle">
              Score {min}+{" "}
              <input
                aria-label="Minimum risk score"
                type="range"
                min="0"
                max="100"
                step="10"
                value={min}
                onChange={(e) => M(+e.target.value)}
              />
            </span>
            <label className="toggle">
              <input type="checkbox" checked={showTruth} onChange={(e) => ST(e.target.checked)} /> Ground truth mules
            </label>
            <button
              className="icon-button"
              aria-label="Zoom in"
              onClick={() => {
                if (cy.current && !cy.current.destroyed()) {
                  cy.current.zoom(cy.current.zoom() * 1.2);
                }
              }}
            >
              <ZoomIn size={15} />
            </button>
            <button
              className="icon-button"
              aria-label="Zoom out"
              onClick={() => {
                if (cy.current && !cy.current.destroyed()) {
                  cy.current.zoom(cy.current.zoom() / 1.2);
                }
              }}
            >
              <ZoomOut size={15} />
            </button>
            <button
              className="icon-button"
              aria-label="Fit graph"
              onClick={() => {
                if (cy.current && !cy.current.destroyed()) {
                  cy.current.fit(undefined, 25);
                }
              }}
            >
              <Maximize2 size={15} />
            </button>
          </div>
          <div ref={ref} className="graph-visual" aria-label="Interactive transaction network graph" />
        </section>
        <aside className="card graph-side">
          <h3>Graph legend</h3>
          <div className="legend">
            {Object.entries(riskColors).map(([name, color]) => (
              <span key={name}>
                <i style={{ background: color }} />
                {name} risk
              </span>
            ))}
            <span>
              <i className="hub-legend" />
              Legitimate hub
            </span>
            <span>
              <i style={{ background: "#fff", border: "3px solid #141727" }} />
              Ground-truth mule
            </span>
          </div>
          <div className="graph-note">
            {visible.length} of {g.data?.nodes.length} accounts visible. Select a node to inspect its risk signals and
            flow.
          </div>
        </aside>
      </div>
      {selected && (
        <AccountDrawer
          account={selected}
          all={a.data ?? []}
          graph={g.data}
          descriptions={descriptions}
          onClose={() => {
            Sel(null);
            useUI.getState().setSelectedAccount(null);
          }}
        />
      )}
    </>
  );
}
