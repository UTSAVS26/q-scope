/** Exact decimal arithmetic on API amount strings (never floats). Amounts have at most 4 decimals. */
const SCALE = 4;

function toUnits(amount: string): bigint {
  const [whole = "0", fraction = ""] = amount.split(".");
  return BigInt(whole + fraction.padEnd(SCALE, "0").slice(0, SCALE));
}

function fromUnits(units: bigint): string {
  const text = units.toString().padStart(SCALE + 1, "0");
  const whole = text.slice(0, -SCALE);
  const fraction = text.slice(-SCALE).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

/** Totals per currency. Different currencies are never added together. */
export function totalsByCurrency(
  items: { amount: string; currency: string }[],
): Record<string, string> {
  const sums = new Map<string, bigint>();
  for (const item of items) {
    sums.set(
      item.currency,
      (sums.get(item.currency) ?? 0n) + toUnits(item.amount),
    );
  }
  return Object.fromEntries(
    [...sums.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, units]) => [currency, fromUnits(units)]),
  );
}

/** "1,200.5 USD" with grouped thousands; the decimals stay exactly as stored. */
export function formatAmount(amount: string, currency: string): string {
  const [whole = "0", fraction] = amount.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${fraction ? `${grouped}.${fraction}` : grouped} ${currency}`;
}
