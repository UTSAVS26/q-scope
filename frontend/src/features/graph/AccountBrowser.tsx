import { useState } from "react";
import { Alert } from "../../components/ui/Alert";
import { Pager } from "../../components/ui/Pager";
import { useNodes } from "./api";
import { useGraphId, useWindow } from "./graphContext";
import { QueryProblem } from "./QueryProblem";

/** A paged list of accounts (with their degrees) to start exploring from. */
export function AccountBrowser({
  onOpen,
}: {
  onOpen: (account: string) => void;
}) {
  const graphId = useGraphId();
  const [window] = useWindow();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("");
  const nodes = useNodes(graphId, page, window);

  if (nodes.isPending) return <p role="status">Loading accounts…</p>;
  if (nodes.isError) return <QueryProblem error={nodes.error} />;
  const { items, page: meta } = nodes.data;
  const shown = filter
    ? items.filter((node) =>
        node.external_account_id.toLowerCase().includes(filter.toLowerCase()),
      )
    : items;

  return (
    <div>
      <div className="field" style={{ maxWidth: 320 }}>
        <label htmlFor="account-filter">Filter this page</label>
        <input
          id="account-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      {items.length === 0 && (
        <Alert tone="warn">No accounts in this time window.</Alert>
      )}
      <table className="data">
        <caption className="sr-only">
          Accounts, with how many transactions each sent and received
        </caption>
        <thead>
          <tr>
            <th>Account</th>
            <th>Received</th>
            <th>Sent</th>
            <th>
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((node) => (
            <tr key={node.external_account_id}>
              <td className="mono">{node.external_account_id}</td>
              <td className="num">{node.in_degree}</td>
              <td className="num">{node.out_degree}</td>
              <td>
                <button
                  className="btn"
                  aria-label={`Explore ${node.external_account_id}`}
                  onClick={() => onOpen(node.external_account_id)}
                >
                  Explore
                </button>
              </td>
            </tr>
          ))}
          {items.length > 0 && shown.length === 0 && (
            <tr>
              <td colSpan={4} className="muted">
                Nothing on this page matches.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <Pager
        page={page}
        pageSize={meta.page_size}
        total={meta.total_item_count}
        onPage={setPage}
      />
    </div>
  );
}
