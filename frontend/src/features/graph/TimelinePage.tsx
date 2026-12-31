import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import { Alert } from "../../components/ui/Alert";
import { useGraphSummary, useTemporalView, type Bucket } from "./api";
import { ComputedNote } from "./ComputedNote";
import { CurrencyTotals } from "./CurrencyTotals";
import { useGraphId, useWindow } from "./graphContext";
import { Histogram } from "./Histogram";
import { formatAmount } from "./money";
import { QueryProblem } from "./QueryProblem";
import { TransactionTable } from "./TransactionTable";
import { bucketLabel, cumulative, selectionToWindow } from "./timeline";
import {
  formatInstant,
  isWindowSet,
  justAfter,
  type TimeWindow,
} from "./window";

const BUCKETS: { value: Bucket; label: string }[] = [
  { value: "hour", label: "Hour" },
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

export function TimelinePage() {
  const graphId = useGraphId();
  const { search } = useLocation();
  const [window, setWindow] = useWindow();
  const [bucket, setBucket] = useState<Bucket>("day");
  const summary = useGraphSummary(graphId);

  // The range charted: the chosen window, or the whole life of the graph.
  const range: TimeWindow = useMemo(() => {
    if (window.start && window.end) return window;
    const earliest = summary.data?.earliest_transaction_at;
    const latest = summary.data?.latest_transaction_at;
    return {
      start: window.start ?? earliest ?? undefined,
      end: window.end ?? (latest ? justAfter(latest) : undefined),
    };
  }, [window, summary.data]);

  const view = useTemporalView(graphId, range, bucket);
  const buckets = useMemo(() => view.data?.activity_buckets ?? [], [view.data]);
  const running = useMemo(() => cumulative(buckets), [buckets]);

  const [cursor, setCursor] = useState<number | undefined>();
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setCursor((current) => {
        const next = current === undefined ? 0 : current + 1;
        if (next >= buckets.length) {
          setPlaying(false);
          return buckets.length - 1;
        }
        return next;
      });
    }, 350);
    return () => clearInterval(timer);
  }, [playing, buckets.length]);

  const needsWindow = range.start === undefined || range.end === undefined;
  const replayAt = cursor === undefined ? undefined : running[cursor];

  return (
    <>
      <div className="row toolbar">
        <div className="field">
          <label htmlFor="bucket">Group by</label>
          <select
            id="bucket"
            value={bucket}
            onChange={(e) => setBucket(e.target.value as Bucket)}
          >
            {BUCKETS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <Link
          className="btn"
          to={{ pathname: `/graphs/${graphId}/explore`, search }}
        >
          Explore this window
        </Link>
      </div>

      {needsWindow && summary.isError && (
        <Alert tone="warn">
          This graph is too large to chart in one go. Choose a time window in
          the box above, then the chart appears.
        </Alert>
      )}
      {needsWindow && summary.isPending && <p role="status">Loading…</p>}
      {!needsWindow && view.isPending && (
        <p role="status">Loading the timeline…</p>
      )}
      {view.isError && <QueryProblem error={view.error} />}

      {view.data && (
        <section className="card" aria-labelledby="activity-heading">
          <h2 id="activity-heading">Activity</h2>
          <p className="muted">
            {view.data.edge_count_in_window.toLocaleString("en")} transactions
            from {formatInstant(view.data.window_start)} to{" "}
            {formatInstant(view.data.window_end)}
          </p>
          {buckets.length === 0 ? (
            <p className="muted">No transactions in this time window.</p>
          ) : (
            <>
              <Histogram
                buckets={buckets}
                bucket={bucket}
                rangeStart={view.data.window_start}
                rangeEnd={view.data.window_end}
                cursor={cursor}
                label={`Transactions per ${bucket}, ${buckets.length} bars`}
                onSelect={(a, b) =>
                  setWindow(
                    selectionToWindow(buckets, a, b, view.data.window_end),
                  )
                }
              />
              <div className="row">
                <button
                  className="btn"
                  onClick={() => {
                    if (playing) setPlaying(false);
                    else {
                      if (cursor === undefined || cursor >= buckets.length - 1)
                        setCursor(undefined);
                      setPlaying(true);
                    }
                  }}
                >
                  {playing ? "Pause replay" : "Replay"}
                </button>
                {cursor !== undefined && replayAt && (
                  <span role="status" aria-live="polite">
                    Up to {bucketLabel(buckets[cursor]!.bucket_start, bucket)}:{" "}
                    <strong>{replayAt.count.toLocaleString("en")}</strong>{" "}
                    transactions
                    {Object.entries(replayAt.totals).map(
                      ([currency, amount]) => (
                        <span key={currency}>
                          {" "}
                          · {formatAmount(amount, currency)}
                        </span>
                      ),
                    )}
                  </span>
                )}
                {isWindowSet(window) && (
                  <button
                    className="btn"
                    onClick={() =>
                      setWindow({ start: undefined, end: undefined })
                    }
                  >
                    Use all time
                  </button>
                )}
              </div>
              <p className="hint">
                Drag across the bars to zoom into a stretch of time. This sets
                the window for every screen in this graph.
              </p>
              <CurrencyTotals
                label="Total in this range"
                items={buckets.flatMap((b) =>
                  Object.entries(b.total_amount_by_currency).map(
                    ([currency, amount]) => ({
                      currency,
                      amount,
                    }),
                  ),
                )}
              />
              <details>
                <summary>Show the bars as a table</summary>
                <table className="data">
                  <caption className="sr-only">Activity per {bucket}</caption>
                  <thead>
                    <tr>
                      <th>Starting</th>
                      <th>Transactions</th>
                      <th>Money moved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {buckets.map((b) => (
                      <tr key={b.bucket_start}>
                        <td>{bucketLabel(b.bucket_start, bucket)}</td>
                        <td className="num">{b.transaction_count}</td>
                        <td className="num">
                          {Object.entries(b.total_amount_by_currency)
                            .map(([currency, amount]) =>
                              formatAmount(amount, currency),
                            )
                            .join(" · ") || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
              <ComputedNote>
                Each bar counts the transactions in one {bucket}, with the{" "}
                {bucket} cut at midnight UTC (weeks start on Monday). Money is
                added up separately for each currency, exactly, and amounts in
                different currencies are never added together.
              </ComputedNote>
            </>
          )}
        </section>
      )}

      {view.data && (
        <section className="card" aria-labelledby="edges-heading">
          <h2 id="edges-heading">Transactions</h2>
          {view.data.is_truncated && (
            <Alert tone="warn">
              Showing the first {view.data.edges.length} of{" "}
              {view.data.edge_count_in_window.toLocaleString("en")} transactions
              in this window, earliest first. Narrow the window to see others.
            </Alert>
          )}
          <TransactionTable
            edges={view.data.edges}
            caption="Transactions in the time window"
          />
        </section>
      )}
    </>
  );
}
