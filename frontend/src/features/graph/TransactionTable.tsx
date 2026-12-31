import { formatInstant } from "./window";
import { formatAmount } from "./money";
import type { EdgeRecord } from "./graphData";

export function TransactionTable({
  edges,
  caption,
  onOpenAccount,
  compact = false,
}: {
  edges: EdgeRecord[];
  caption: string;
  onOpenAccount?: (account: string) => void;
  /** Leaves out the transaction id column, for narrow places. */
  compact?: boolean;
}) {
  const account = (id: string) =>
    onOpenAccount ? (
      <button className="link" onClick={() => onOpenAccount(id)}>
        {id}
      </button>
    ) : (
      id
    );
  return (
    <table className="data">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th>When</th>
          <th>From</th>
          <th>To</th>
          <th>Amount</th>
          {!compact && <th>Transaction</th>}
        </tr>
      </thead>
      <tbody>
        {edges.map((edge) => (
          <tr key={edge.source_transaction_id}>
            <td>{formatInstant(edge.occurred_at)}</td>
            <td className="mono">{account(edge.source_account)}</td>
            <td className="mono">{account(edge.destination_account)}</td>
            <td className="num">{formatAmount(edge.amount, edge.currency)}</td>
            {!compact && <td className="mono">{edge.source_transaction_id}</td>}
          </tr>
        ))}
        {edges.length === 0 && (
          <tr>
            <td colSpan={compact ? 4 : 5} className="muted">
              No transactions.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
