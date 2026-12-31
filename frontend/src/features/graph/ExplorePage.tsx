import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Alert } from "../../components/ui/Alert";
import { AccountBrowser } from "./AccountBrowser";
import { AccountInspector } from "./AccountInspector";
import { useSubgraph } from "./api";
import { GraphCanvas, type LayoutName } from "./GraphCanvas";
import { toCanvasGraph } from "./graphData";
import { useGraphId, useWindow } from "./graphContext";
import { QueryProblem } from "./QueryProblem";
import { TransactionTable } from "./TransactionTable";

const LAYOUTS: { value: LayoutName; label: string }[] = [
  { value: "natural", label: "Natural" },
  { value: "ring", label: "Ring" },
  { value: "time", label: "Over time" },
];

export function ExplorePage() {
  const graphId = useGraphId();
  const [window] = useWindow();
  const [search, setSearch] = useSearchParams();
  const account = search.get("account") ?? undefined;
  const hops = Math.min(3, Math.max(1, Number(search.get("hops")) || 1));

  const [typed, setTyped] = useState(account ?? "");
  const [layout, setLayout] = useState<LayoutName>("natural");
  const [view, setView] = useState<"graph" | "table">("graph");
  const [selected, setSelected] = useState<string | undefined>();
  const [pinned, setPinned] = useState<ReadonlySet<string>>(new Set());
  const [tidyCount, setTidyCount] = useState(0);

  const subgraph = useSubgraph(graphId, account, hops, window);
  const data = subgraph.data;
  const canvasGraph = useMemo(
    () =>
      data && account ? toCanvasGraph(data.nodes, data.edges, account) : null,
    [data, account],
  );

  function open(next: string, nextHops = hops) {
    const params = new URLSearchParams(search);
    params.set("account", next);
    params.set("hops", String(nextHops));
    setSearch(params);
    setTyped(next);
    setSelected(next);
  }

  function togglePin(id: string) {
    setPinned((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  const inspected = selected ?? account;

  return (
    <>
      <form
        className="row explorer-form"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = typed.trim();
          if (trimmed) open(trimmed);
        }}
      >
        <div className="field" style={{ minWidth: 260 }}>
          <label htmlFor="account">Account</label>
          <input
            id="account"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="An account id, exactly as in the file"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <div className="field">
          <label htmlFor="hops">Show accounts within</label>
          <select
            id="hops"
            value={hops}
            onChange={(e) => account && open(account, Number(e.target.value))}
            disabled={!account}
          >
            <option value={1}>1 step</option>
            <option value={2}>2 steps</option>
            <option value={3}>3 steps</option>
          </select>
        </div>
        <button
          className="btn btn-primary"
          type="submit"
          disabled={!typed.trim()}
        >
          Explore
        </button>
      </form>

      {!account && (
        <section className="card">
          <h2>Pick an account to start</h2>
          <p className="muted">
            Type an account id above, or choose one from this list. The picture
            shows that account and the accounts around it, never the whole
            graph.
          </p>
          <AccountBrowser onOpen={(id) => open(id)} />
        </section>
      )}

      {account && subgraph.isPending && (
        <p role="status">Loading the neighbourhood…</p>
      )}
      {account && subgraph.isError && (
        <QueryProblem error={subgraph.error} accountQuestion />
      )}

      {data && canvasGraph && (
        <>
          {data.is_truncated && (
            <Alert tone="warn">
              This neighbourhood is bigger than can be drawn, so only the
              closest accounts are shown. Pick a nearer account, show fewer
              steps, or narrow the time window to see the rest.
            </Alert>
          )}
          <div className="row toolbar" role="toolbar" aria-label="View options">
            <div className="field">
              <label htmlFor="layout">Layout</label>
              <select
                id="layout"
                value={layout}
                onChange={(e) => setLayout(e.target.value as LayoutName)}
                disabled={view === "table"}
              >
                {LAYOUTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              className="btn"
              onClick={() => setTidyCount((n) => n + 1)}
              disabled={view === "table"}
            >
              Tidy
            </button>
            <button
              className="btn"
              aria-pressed={view === "table"}
              onClick={() => setView(view === "graph" ? "table" : "graph")}
            >
              {view === "graph" ? "Show as table" : "Show as graph"}
            </button>
            <span className="muted">
              {data.nodes.length} accounts · {data.edges.length} transactions
            </span>
          </div>

          <div className="explorer">
            <div>
              {view === "graph" ? (
                <GraphCanvas
                  graph={canvasGraph}
                  layout={layout}
                  selected={inspected}
                  pinned={pinned}
                  tidyCount={tidyCount}
                  onSelect={setSelected}
                  onOpen={(id) => open(id)}
                />
              ) : (
                <section
                  className="card"
                  aria-label="Accounts and transactions as tables"
                >
                  <h3>Accounts</h3>
                  <table className="data">
                    <caption className="sr-only">Accounts in this view</caption>
                    <thead>
                      <tr>
                        <th>Account</th>
                        <th>Received</th>
                        <th>Sent</th>
                        <th>
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.nodes.map((node) => (
                        <tr key={node.external_account_id}>
                          <td className="mono">
                            {node.external_account_id}
                            {node.external_account_id === account && (
                              <span className="muted"> (centre)</span>
                            )}
                          </td>
                          <td className="num">{node.in_degree}</td>
                          <td className="num">{node.out_degree}</td>
                          <td>
                            <button
                              className="btn"
                              onClick={() =>
                                setSelected(node.external_account_id)
                              }
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <h3>Transactions</h3>
                  <TransactionTable
                    edges={data.edges}
                    caption="Transactions in this view"
                    onOpenAccount={(id) => open(id)}
                  />
                </section>
              )}
              {view === "graph" && (
                <p className="hint">
                  Click an account to inspect it, double-click to centre on it,
                  drag to move one. Prefer a table? Use “Show as table”.
                </p>
              )}
            </div>
            {inspected && (
              <AccountInspector
                account={inspected}
                subgraph={data}
                pinned={pinned.has(inspected)}
                isCenter={inspected === account}
                onOpen={(id) => open(id)}
                onTogglePin={() => togglePin(inspected)}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}
