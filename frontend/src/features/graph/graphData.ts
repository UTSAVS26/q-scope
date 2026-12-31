import type { components } from "../../types/apiSchema";

export type EdgeRecord = components["schemas"]["EdgeRecord"];
export type NodeRecord = components["schemas"]["NodeRecord"];

export interface CanvasNode {
  id: string;
  label: string;
  inDegree: number;
  outDegree: number;
  isCenter: boolean;
}

export interface CanvasEdge {
  /** Unique per transaction, so parallel edges stay separate. */
  id: string;
  source: string;
  target: string;
  amount: string;
  currency: string;
  occurredAt: string;
}

export interface CanvasGraph {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

/**
 * Turns a subgraph answer into what the canvas draws. Every transaction is its own edge, so
 * parallel edges between two accounts stay separate (the renderer curves them apart).
 */
export function toCanvasGraph(
  nodes: NodeRecord[],
  edges: EdgeRecord[],
  centerAccount: string,
): CanvasGraph {
  const known = new Set(nodes.map((node) => node.external_account_id));
  const drawable = edges.filter(
    (edge) =>
      known.has(edge.source_account) && known.has(edge.destination_account),
  );
  return {
    nodes: nodes.map((node) => ({
      id: node.external_account_id,
      label: node.external_account_id,
      inDegree: node.in_degree,
      outDegree: node.out_degree,
      isCenter: node.external_account_id === centerAccount,
    })),
    edges: drawable.map((edge) => ({
      id: `e:${edge.source_transaction_id}`,
      source: edge.source_account,
      target: edge.destination_account,
      amount: edge.amount,
      currency: edge.currency,
      occurredAt: edge.occurred_at,
    })),
  };
}

/**
 * "Over time" layout: accounts are placed left to right by the time of their first transaction
 * in view, so money visibly flows rightwards. Accounts that start at about the same time share a
 * column and are stacked. Returns positions inside a width x height box.
 */
const COLUMN_COUNT = 12;

export function overTimePositions(
  graph: CanvasGraph,
  width: number,
  height: number,
): Record<string, { x: number; y: number }> {
  const first = new Map<string, number>();
  for (const edge of graph.edges) {
    const time = Date.parse(edge.occurredAt);
    for (const id of [edge.source, edge.target]) {
      first.set(id, Math.min(first.get(id) ?? Infinity, time));
    }
  }
  const times = [...first.values()];
  if (times.length === 0) {
    return Object.fromEntries(
      graph.nodes.map((node) => [node.id, { x: 0, y: height / 2 }]),
    );
  }
  const min = Math.min(...times);
  const span = Math.max(1, Math.max(...times) - min);

  const columns = new Map<number, string[]>();
  const ordered = [...first.entries()].sort(
    ([a, x], [b, y]) => x - y || a.localeCompare(b),
  );
  for (const [id, time] of ordered) {
    const column = Math.round(((time - min) / span) * COLUMN_COUNT);
    columns.set(column, [...(columns.get(column) ?? []), id]);
  }
  const tallest = Math.max(...[...columns.values()].map((ids) => ids.length));
  const positions: Record<string, { x: number; y: number }> = {};
  for (const [column, ids] of columns) {
    ids.forEach((id, row) => {
      positions[id] = {
        x: (column / COLUMN_COUNT) * width,
        y: ((row + 1) / (tallest + 1)) * height,
      };
    });
  }
  // An account with no transaction in view (for example the centre of an empty neighbourhood).
  for (const node of graph.nodes) {
    positions[node.id] ??= { x: 0, y: height / 2 };
  }
  return positions;
}
