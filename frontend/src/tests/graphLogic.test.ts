import { describe, expect, it } from "vitest";
import { overTimePositions, toCanvasGraph } from "../features/graph/graphData";
import { formatAmount, totalsByCurrency } from "../features/graph/money";
import {
  bucketLabel,
  cumulative,
  selectionToWindow,
  type ActivityBucket,
} from "../features/graph/timeline";
import {
  formatInstant,
  fromInputValue,
  isWindowInvalid,
  justAfter,
  toInputValue,
  windowFromSearch,
  windowToSearch,
} from "../features/graph/window";

const edge = (
  id: string,
  from: string,
  to: string,
  at: string,
  amount = "10",
  currency = "USD",
) => ({
  source_transaction_id: id,
  source_account: from,
  destination_account: to,
  amount,
  currency,
  occurred_at: at,
  transaction_type: null,
});
const node = (id: string, in_degree = 1, out_degree = 1) => ({
  external_account_id: id,
  in_degree,
  out_degree,
});

describe("time window", () => {
  it("reads valid dates from the address and ignores bad ones", () => {
    const window = windowFromSearch(
      new URLSearchParams("from=2026-03-01T00:00:00Z&to=nonsense"),
    );
    expect(window).toEqual({
      start: "2026-03-01T00:00:00.000Z",
      end: undefined,
    });
  });

  it("writes and clears the window without touching other parameters", () => {
    const written = windowToSearch(
      { start: "2026-03-01T00:00:00.000Z", end: undefined },
      new URLSearchParams("account=A&to=old"),
    );
    expect(written.get("from")).toBe("2026-03-01T00:00:00.000Z");
    expect(written.get("to")).toBeNull();
    expect(written.get("account")).toBe("A");
  });

  it("flags a window whose start is not before its end", () => {
    expect(
      isWindowInvalid({
        start: "2026-03-02T00:00:00Z",
        end: "2026-03-01T00:00:00Z",
      }),
    ).toBe(true);
    expect(
      isWindowInvalid({
        start: "2026-03-01T00:00:00Z",
        end: "2026-03-02T00:00:00Z",
      }),
    ).toBe(false);
    expect(
      isWindowInvalid({ start: undefined, end: "2026-03-02T00:00:00Z" }),
    ).toBe(false);
  });

  it("reads and writes input boxes as UTC", () => {
    expect(fromInputValue("2026-03-01T09:30")).toBe("2026-03-01T09:30:00.000Z");
    expect(toInputValue("2026-03-01T09:30:00.000Z")).toBe("2026-03-01T09:30");
    expect(fromInputValue("")).toBeUndefined();
  });

  it("formats instants the same way for everyone", () => {
    expect(formatInstant("2026-03-01T09:30:45Z")).toBe("2026-03-01 09:30 UTC");
    expect(formatInstant(null)).toBe("—");
  });

  it("makes an exclusive end that includes the given instant", () => {
    expect(justAfter("2026-03-01T00:00:00.000Z")).toBe(
      "2026-03-01T00:00:00.001Z",
    );
  });
});

describe("money", () => {
  it("adds exactly, one currency at a time", () => {
    expect(
      totalsByCurrency([
        { amount: "0.1", currency: "USD" },
        { amount: "0.2", currency: "USD" },
        { amount: "5", currency: "EUR" },
        { amount: "1234.5678", currency: "USD" },
      ]),
    ).toEqual({ EUR: "5", USD: "1234.8678" });
  });

  it("keeps trailing precision and handles zero", () => {
    expect(totalsByCurrency([{ amount: "0.0001", currency: "USD" }])).toEqual({
      USD: "0.0001",
    });
    expect(totalsByCurrency([])).toEqual({});
  });

  it("groups thousands without changing the decimals", () => {
    expect(formatAmount("1234567.50", "USD")).toBe("1,234,567.50 USD");
    expect(formatAmount("12", "EUR")).toBe("12 EUR");
  });
});

describe("canvas data", () => {
  it("keeps every transaction as its own edge and marks the centre", () => {
    const graph = toCanvasGraph(
      [node("A"), node("B")],
      [
        edge("t1", "A", "B", "2026-01-01T00:00:00Z"),
        edge("t2", "A", "B", "2026-01-02T00:00:00Z"),
      ],
      "A",
    );
    expect(graph.edges.map((e) => e.id)).toEqual(["e:t1", "e:t2"]);
    expect(graph.nodes.find((n) => n.id === "A")?.isCenter).toBe(true);
    expect(graph.nodes.find((n) => n.id === "B")?.isCenter).toBe(false);
  });

  it("drops edges whose account is not among the returned accounts", () => {
    const graph = toCanvasGraph(
      [node("A")],
      [edge("t1", "A", "Z", "2026-01-01T00:00:00Z")],
      "A",
    );
    expect(graph.edges).toEqual([]);
  });

  it("places accounts left to right by their first transaction", () => {
    const graph = toCanvasGraph(
      [node("A"), node("B"), node("C")],
      [
        edge("t1", "A", "B", "2026-01-01T00:00:00Z"),
        edge("t2", "B", "C", "2026-02-01T00:00:00Z"),
      ],
      "A",
    );
    const at = overTimePositions(graph, 1200, 600);
    expect(at.A.x).toBeLessThan(at.C.x);
    expect(at.B.x).toBeLessThanOrEqual(at.C.x);
    expect(Object.keys(at).sort()).toEqual(["A", "B", "C"]);
  });

  it("still places an account that has no transactions in view", () => {
    const graph = toCanvasGraph([node("A", 0, 0)], [], "A");
    expect(overTimePositions(graph, 800, 400)).toEqual({ A: { x: 0, y: 200 } });
  });
});

describe("timeline", () => {
  const buckets: ActivityBucket[] = [
    {
      bucket_start: "2026-01-01T00:00:00Z",
      transaction_count: 2,
      total_amount_by_currency: { USD: "10" },
    },
    {
      bucket_start: "2026-02-01T00:00:00Z",
      transaction_count: 3,
      total_amount_by_currency: { USD: "5.5", EUR: "1" },
    },
    {
      bucket_start: "2026-03-01T00:00:00Z",
      transaction_count: 1,
      total_amount_by_currency: { EUR: "2" },
    },
  ];

  it("turns a dragged selection into a window, whichever way it was dragged", () => {
    expect(selectionToWindow(buckets, 0, 1, "2026-04-01T00:00:00Z")).toEqual({
      start: "2026-01-01T00:00:00Z",
      end: "2026-03-01T00:00:00Z",
    });
    expect(selectionToWindow(buckets, 2, 1, "2026-04-01T00:00:00Z")).toEqual({
      start: "2026-02-01T00:00:00Z",
      end: "2026-04-01T00:00:00Z",
    });
  });

  it("returns an empty window when there are no buckets", () => {
    expect(selectionToWindow([], 0, 0, "2026-04-01T00:00:00Z")).toEqual({
      start: undefined,
      end: undefined,
    });
  });

  it("keeps running totals per currency for the replay", () => {
    const running = cumulative(buckets);
    expect(running.map((r) => r.count)).toEqual([2, 5, 6]);
    expect(running[1]?.totals).toEqual({ EUR: "1", USD: "15.5" });
    expect(running[2]?.totals).toEqual({ EUR: "3", USD: "15.5" });
  });

  it("labels buckets in UTC", () => {
    expect(bucketLabel("2026-03-01T14:00:00Z", "hour")).toBe(
      "2026-03-01 14:00",
    );
    expect(bucketLabel("2026-03-01T14:00:00Z", "day")).toBe("2026-03-01");
  });
});
