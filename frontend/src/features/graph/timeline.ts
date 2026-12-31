import type { TemporalView } from "./api";
import { totalsByCurrency } from "./money";
import type { TimeWindow } from "./window";

export type ActivityBucket = TemporalView["activity_buckets"][number];

/**
 * The time window covered by buckets first..last (indices, either order). A bucket ends where the
 * next one starts, so months of different lengths need no special handling; the last bucket ends
 * at the end of the range being shown.
 */
export function selectionToWindow(
  buckets: ActivityBucket[],
  a: number,
  b: number,
  rangeEnd: string,
): TimeWindow {
  const first = Math.max(0, Math.min(a, b));
  const last = Math.min(buckets.length - 1, Math.max(a, b));
  const startBucket = buckets[first];
  if (!startBucket) return { start: undefined, end: undefined };
  const next = buckets[last + 1];
  return {
    start: startBucket.bucket_start,
    end: next ? next.bucket_start : rangeEnd,
  };
}

/** Running totals up to and including each bucket, for the replay. */
export function cumulative(buckets: ActivityBucket[]) {
  let count = 0;
  const amounts: { amount: string; currency: string }[] = [];
  return buckets.map((bucket) => {
    count += bucket.transaction_count;
    for (const [currency, amount] of Object.entries(
      bucket.total_amount_by_currency,
    )) {
      amounts.push({ amount, currency });
    }
    return { count, totals: totalsByCurrency(amounts) };
  });
}

/** Buckets are cut in UTC: label them the same way for everyone. */
export function bucketLabel(iso: string, bucket: string): string {
  const text = new Date(iso).toISOString();
  return bucket === "hour"
    ? `${text.slice(0, 10)} ${text.slice(11, 16)}`
    : text.slice(0, 10);
}
