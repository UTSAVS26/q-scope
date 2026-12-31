import { useState } from "react";
import { Pager } from "../../components/ui/Pager";
import { useAccountEdges, type Subgraph } from "./api";
import { CurrencyTotals } from "./CurrencyTotals";
import { useGraphId, useWindow } from "./graphContext";
import { QueryProblem } from "./QueryProblem";
import { TransactionTable } from "./TransactionTable";

function AccountTransactions({
  account,
  direction,
  title,
  onOpen,
}: {
  account: string;
  direction: "source_account" | "destination_account";
  title: string;
  onOpen: (account: string) => void;
}) {
  const graphId = useGraphId();
  const [window] = useWindow();
  const [page, setPage] = useState(1);
  const edges = useAccountEdges(graphId, account, direction, page, window);
  return (
    <section aria-label={title}>
      <h4>{title}</h4>
      {edges.isPending && <p role="status">Loading…</p>}
      {edges.isError && <QueryProblem error={edges.error} />}
      {edges.data && (
        <>
          <TransactionTable
            edges={edges.data.items}
            caption={title}
            onOpenAccount={onOpen}
            compact
          />
          <Pager
            page={page}
            pageSize={edges.data.page.page_size}
            total={edges.data.page.total_item_count}
            onPage={setPage}
          />
        </>
      )}
    </section>
  );
}

export function AccountInspector({
  account,
  subgraph,
  pinned,
  isCenter,
  onOpen,
  onTogglePin,
}: {
  account: string;
  subgraph: Subgraph;
  pinned: boolean;
  isCenter: boolean;
  onOpen: (account: string) => void;
  onTogglePin: () => void;
}) {
  const node = subgraph.nodes.find((n) => n.external_account_id === account);
  const sent = subgraph.edges.filter((e) => e.source_account === account);
  const received = subgraph.edges.filter(
    (e) => e.destination_account === account,
  );

  return (
    <aside className="card inspector" aria-label="Selected account">
      <h3 className="mono">{account}</h3>
      {node && (
        <p className="muted">
          {node.out_degree} sent · {node.in_degree} received (in the time
          window)
        </p>
      )}
      <div className="row">
        {!isCenter && (
          <button className="btn btn-primary" onClick={() => onOpen(account)}>
            Centre here
          </button>
        )}
        <button className="btn" aria-pressed={pinned} onClick={onTogglePin}>
          {pinned ? "Unpin" : "Pin in place"}
        </button>
      </div>
      <CurrencyTotals items={sent} label="Sent, within this view" />
      <CurrencyTotals items={received} label="Received, within this view" />
      <AccountTransactions
        key={`out-${account}`}
        account={account}
        direction="source_account"
        title="Transactions sent"
        onOpen={onOpen}
      />
      <AccountTransactions
        key={`in-${account}`}
        account={account}
        direction="destination_account"
        title="Transactions received"
        onOpen={onOpen}
      />
    </aside>
  );
}
