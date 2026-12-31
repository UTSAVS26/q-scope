import { formatAmount, totalsByCurrency } from "./money";

/** Totals shown one currency at a time: amounts in different currencies are never added. */
export function CurrencyTotals({
  items,
  label,
}: {
  items: { amount: string; currency: string }[];
  label: string;
}) {
  const totals = Object.entries(totalsByCurrency(items));
  if (totals.length === 0) return null;
  return (
    <p className="muted">
      {label}:{" "}
      {totals.map(([currency, amount], index) => (
        <span key={currency}>
          {index > 0 && " · "}
          <strong className="num">{formatAmount(amount, currency)}</strong>
        </span>
      ))}
    </p>
  );
}
