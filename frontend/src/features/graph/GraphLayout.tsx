import { Link, NavLink, Outlet, useLocation } from "react-router";
import { Alert } from "../../components/ui/Alert";
import { useGraph } from "./api";
import { QueryProblem } from "./QueryProblem";
import { useGraphId, useWindow } from "./graphContext";
import { WindowControls } from "./WindowControls";
import { formatInstant, isWindowSet } from "./window";

const TABS = [
  { to: "explore", label: "Explore" },
  { to: "timeline", label: "Timeline" },
  { to: "paths", label: "Paths" },
] as const;

export function GraphLayout() {
  const graphId = useGraphId();
  const graph = useGraph(graphId);
  const [window, setWindow] = useWindow();
  const { search } = useLocation();

  if (graph.isPending) return <p role="status">Loading…</p>;
  if (graph.isError) {
    return (
      <>
        <QueryProblem error={graph.error} />
        <Link to="/datasets">Back to datasets</Link>
      </>
    );
  }
  const data = graph.data;

  return (
    <>
      <p>
        <Link to={`/datasets/${data.dataset_id}`}>← Dataset</Link>
      </p>
      <div className="page-head">
        <div>
          <h1>
            Graph <span className="muted">v{data.version_number}</span>
          </h1>
          <p className="muted">
            {data.node_count.toLocaleString("en")} accounts ·{" "}
            {data.edge_count.toLocaleString("en")} transactions
          </p>
        </div>
      </div>

      <nav className="tabs" aria-label="Graph views">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={{ pathname: tab.to, search }}
            className="tab"
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <details className="card window" open={isWindowSet(window)}>
        <summary>
          Time window:{" "}
          {isWindowSet(window)
            ? `${formatInstant(window.start)} to ${formatInstant(window.end)}`
            : "all time"}
        </summary>
        <WindowControls
          key={`${window.start}|${window.end}`}
          window={window}
          onChange={setWindow}
        />
      </details>
      {window.end === undefined && window.start === undefined ? null : (
        <Alert tone="warn">
          Every number on these screens counts only transactions inside the time
          window above.
        </Alert>
      )}

      <Outlet context={{ graph: data }} />
    </>
  );
}
