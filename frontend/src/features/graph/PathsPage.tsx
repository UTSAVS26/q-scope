import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";
import { Alert } from "../../components/ui/Alert";
import {
  usePaths,
  useReachability,
  type PathSearch,
  type ReachSearch,
} from "./api";
import { ComputedNote } from "./ComputedNote";
import { useGraphId, useWindow } from "./graphContext";
import { QueryProblem } from "./QueryProblem";
import { TransactionTable } from "./TransactionTable";
import { formatInstant } from "./window";

function PathFinder() {
  const graphId = useGraphId();
  const [window] = useWindow();
  const { search } = useLocation();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [mode, setMode] = useState<PathSearch["mode"]>("time_respecting");
  const [ordering, setOrdering] = useState<PathSearch["ordering"]>("strict");
  const [kind, setKind] = useState<PathSearch["kind"]>("simple");
  const [hops, setHops] = useState(4);
  const [submitted, setSubmitted] = useState<PathSearch | null>(null);
  const paths = usePaths(graphId, submitted, window);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (from.trim() && to.trim()) {
      setSubmitted({
        from: from.trim(),
        to: to.trim(),
        mode,
        ordering,
        kind,
        hops,
      });
    }
  }
  const sameAccount = from.trim() !== "" && from.trim() === to.trim();

  return (
    <section className="card" aria-labelledby="paths-heading">
      <h2 id="paths-heading">Find paths between two accounts</h2>
      <form onSubmit={submit}>
        <div className="row">
          <div className="field">
            <label htmlFor="path-from">From account</label>
            <input
              id="path-from"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="field">
            <label htmlFor="path-to">To account</label>
            <input
              id="path-to"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="field">
            <label htmlFor="path-hops">Longest path</label>
            <select
              id="path-hops"
              value={hops}
              onChange={(e) => setHops(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "transaction" : "transactions"}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="choice">
          <legend>Time order</legend>
          <label>
            <input
              type="radio"
              name="mode"
              checked={mode === "time_respecting"}
              onChange={() => setMode("time_respecting")}
            />{" "}
            Follow time: each transaction must happen after the one before it
            (recommended)
          </label>
          <label>
            <input
              type="radio"
              name="mode"
              checked={mode === "static"}
              onChange={() => setMode("static")}
            />{" "}
            Ignore time: any chain of transactions counts
          </label>
        </fieldset>

        {mode === "time_respecting" && (
          <fieldset className="choice">
            <legend>When two transactions share the same timestamp</legend>
            <label>
              <input
                type="radio"
                name="ordering"
                checked={ordering === "strict"}
                onChange={() => setOrdering("strict")}
              />{" "}
              The next one must be strictly later
            </label>
            <label>
              <input
                type="radio"
                name="ordering"
                checked={ordering === "non_strict"}
                onChange={() => setOrdering("non_strict")}
              />{" "}
              The next one may happen at the same moment
            </label>
          </fieldset>
        )}

        <fieldset className="choice">
          <legend>Path kind</legend>
          <label>
            <input
              type="radio"
              name="kind"
              checked={kind === "simple"}
              onChange={() => setKind("simple")}
            />{" "}
            Simple: never passes through an account twice
          </label>
          <label>
            <input
              type="radio"
              name="kind"
              checked={kind === "walk"}
              onChange={() => setKind("walk")}
            />{" "}
            May loop: can return to an account, but uses each transaction once
          </label>
        </fieldset>

        {sameAccount && (
          <p className="hint" role="alert">
            Choose two different accounts.
          </p>
        )}
        <button
          className="btn btn-primary"
          type="submit"
          disabled={!from.trim() || !to.trim() || sameAccount}
        >
          Find paths
        </button>
      </form>

      {paths.isFetching && <p role="status">Searching…</p>}
      {paths.isError && <QueryProblem error={paths.error} accountQuestion />}
      {paths.data && !paths.isFetching && (
        <div aria-live="polite">
          <h3>
            {paths.data.paths.length === 0
              ? "No path found"
              : `${paths.data.paths.length} ${paths.data.paths.length === 1 ? "path" : "paths"} found`}
          </h3>
          {paths.data.paths.length === 0 && (
            <p className="muted">
              Money did not travel from {submitted?.from} to {submitted?.to} in{" "}
              {submitted?.hops} transactions or fewer under these rules. Try a
              longer path, a wider time window, or ignoring time order.
            </p>
          )}
          {paths.data.is_truncated && (
            <Alert tone="warn">
              More paths exist than are shown (the search stops at 20 paths or a
              fixed amount of work). Shorten the path, or narrow the time
              window, to see others.
            </Alert>
          )}
          {paths.data.paths.map((path, index) => {
            const first = path.edges[0];
            const last = path.edges[path.edges.length - 1];
            return (
              <article
                key={index}
                className="path"
                aria-label={`Path ${index + 1}`}
              >
                <h4>
                  Path {index + 1}: {path.edges.length}{" "}
                  {path.edges.length === 1 ? "transaction" : "transactions"}
                  {first && last && (
                    <span className="muted">
                      {" "}
                      · {formatInstant(first.occurred_at)} to{" "}
                      {formatInstant(last.occurred_at)}
                    </span>
                  )}
                </h4>
                <TransactionTable
                  edges={path.edges}
                  caption={`Transactions on path ${index + 1}, in order`}
                />
              </article>
            );
          })}
          {submitted && (
            <p>
              <Link
                to={{
                  pathname: `/graphs/${graphId}/explore`,
                  search: `${search ? `${search}&` : "?"}account=${encodeURIComponent(submitted.from)}&hops=2`,
                }}
              >
                See {submitted.from} in the explorer
              </Link>
            </p>
          )}
          <ComputedNote>
            The search starts at the first account and follows transactions that
            leave an account to the account that received the money, up to{" "}
            {submitted?.hops} transactions long.{" "}
            {submitted?.mode === "time_respecting"
              ? `Time order is respected: ${submitted.ordering === "strict" ? "each transaction must be strictly later than the one before" : "each transaction must be at or after the one before"}. `
              : "Time order is ignored. "}
            {submitted?.kind === "simple"
              ? "A path never visits an account twice. "
              : "A path may return to an account but never uses the same transaction twice. "}
            Only transactions inside the time window count. Paths are listed
            earliest first. Amounts are shown per transaction and are not added
            up along a path, because they may be in different currencies.
          </ComputedNote>
        </div>
      )}
    </section>
  );
}

function ReachabilityFinder() {
  const graphId = useGraphId();
  const [window] = useWindow();
  const [source, setSource] = useState("");
  const [ordering, setOrdering] = useState<ReachSearch["ordering"]>("strict");
  const [submitted, setSubmitted] = useState<ReachSearch | null>(null);
  const reach = useReachability(graphId, submitted, window);

  return (
    <section className="card" aria-labelledby="reach-heading">
      <h2 id="reach-heading">
        Where could money from one account have reached?
      </h2>
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          if (source.trim()) setSubmitted({ source: source.trim(), ordering });
        }}
      >
        <div className="field">
          <label htmlFor="reach-source">Starting account</label>
          <input
            id="reach-source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <div className="field">
          <label htmlFor="reach-ordering">
            Transactions at the same moment
          </label>
          <select
            id="reach-ordering"
            value={ordering}
            onChange={(e) =>
              setOrdering(e.target.value as ReachSearch["ordering"])
            }
          >
            <option value="strict">Next must be strictly later</option>
            <option value="non_strict">Next may be at the same moment</option>
          </select>
        </div>
        <button
          className="btn btn-primary"
          type="submit"
          disabled={!source.trim()}
        >
          Find reachable accounts
        </button>
      </form>

      {reach.isFetching && <p role="status">Searching…</p>}
      {reach.isError && <QueryProblem error={reach.error} accountQuestion />}
      {reach.data && !reach.isFetching && (
        <div aria-live="polite">
          <h3>
            {reach.data.reachable_accounts.length - 1} accounts reachable from{" "}
            {reach.data.source_account}
          </h3>
          {reach.data.is_truncated && (
            <Alert tone="warn">
              The list is cut short. Narrow the time window to see the rest.
            </Alert>
          )}
          <table className="data">
            <caption className="sr-only">
              Accounts reachable, with the earliest time money could arrive
            </caption>
            <thead>
              <tr>
                <th>Account</th>
                <th>Earliest arrival</th>
              </tr>
            </thead>
            <tbody>
              {reach.data.reachable_accounts.map((item) => (
                <tr key={item.external_account_id}>
                  <td className="mono">{item.external_account_id}</td>
                  <td>
                    {item.earliest_arrival_at
                      ? formatInstant(item.earliest_arrival_at)
                      : "starting account"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ComputedNote>
            Money leaving the starting account can reach an account if there is
            a chain of transactions where each one happens after the one before
            it
            {reach.data.ordering === "strict"
              ? " (strictly later)"
              : " (at or after)"}
            . The time shown is the earliest moment any such chain could arrive.
            Only transactions inside the time window count.
          </ComputedNote>
        </div>
      )}
    </section>
  );
}

export function PathsPage() {
  return (
    <>
      <PathFinder />
      <ReachabilityFinder />
    </>
  );
}
