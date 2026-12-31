import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GraphCanvas } from "../features/graph/GraphCanvas";
import { toCanvasGraph } from "../features/graph/graphData";

// A stand-in for Cytoscape that records what the wrapper asks of it.
const fake = vi.hoisted(() => {
  const state = {
    handlers: {} as Record<string, (event: unknown) => void>,
    added: [] as { group: string; data: Record<string, unknown> }[],
    layouts: [] as { name: string }[],
    destroyed: 0,
    selected: [] as string[],
    positions: {} as Record<string, { x: number; y: number }>,
  };
  const element = (id: string) => ({
    id: () => id,
    nonempty: () => id in state.positions,
    position: (next?: { x: number; y: number }) => {
      if (next) state.positions[id] = next;
      return state.positions[id] ?? { x: 0, y: 0 };
    },
    select: () => state.selected.push(id),
    addClass: () => undefined,
    removeClass: () => undefined,
  });
  const core = {
    on: (name: string, ...rest: unknown[]) => {
      state.handlers[`${name}${rest.length > 1 ? ":node" : ""}`] = rest[
        rest.length - 1
      ] as (event: unknown) => void;
    },
    batch: (callback: () => void) => callback(),
    elements: () => ({
      remove: () => {
        state.added.length = 0;
      },
    }),
    add: (items: { group: string; data: Record<string, unknown> }[]) =>
      state.added.push(...items),
    nodes: () => {
      const nodes = state.added.filter((item) => item.group === "nodes");
      return {
        length: nodes.length,
        unselect: () => {
          state.selected.length = 0;
        },
        forEach: (callback: (node: ReturnType<typeof element>) => void) =>
          nodes.forEach((item) => callback(element(String(item.data.id)))),
      };
    },
    getElementById: (id: string) => element(id),
    layout: (options: { name: string }) => {
      state.layouts.push(options);
      return { one: () => undefined, run: () => undefined };
    },
    width: () => 900,
    height: () => 500,
    destroy: () => {
      state.destroyed += 1;
    },
  };
  return { state, create: vi.fn(() => core) };
});
vi.mock("cytoscape", () => ({ default: fake.create }));

const graph = toCanvasGraph(
  [
    { external_account_id: "A", in_degree: 1, out_degree: 1 },
    { external_account_id: "B", in_degree: 1, out_degree: 0 },
  ],
  [
    {
      source_transaction_id: "t1",
      source_account: "A",
      destination_account: "B",
      amount: "10",
      currency: "USD",
      occurred_at: "2026-01-01T00:00:00Z",
      transaction_type: null,
    },
  ],
  "A",
);
const props = {
  graph,
  layout: "natural" as const,
  selected: undefined,
  pinned: new Set<string>(),
  tidyCount: 0,
  onSelect: vi.fn(),
  onOpen: vi.fn(),
};

beforeEach(() => {
  fake.state.handlers = {};
  fake.state.added.length = 0;
  fake.state.layouts.length = 0;
  fake.state.destroyed = 0;
  fake.state.selected.length = 0;
  fake.state.positions = {};
  props.onSelect.mockClear();
  props.onOpen.mockClear();
});

describe("GraphCanvas", () => {
  it("draws the accounts and transactions it is given and lays them out", () => {
    render(<GraphCanvas {...props} />);
    const nodes = fake.state.added.filter((item) => item.group === "nodes");
    const edges = fake.state.added.filter((item) => item.group === "edges");
    expect(nodes.map((n) => n.data.id)).toEqual(["A", "B"]);
    expect(edges.map((e) => e.data.id)).toEqual(["e:t1"]);
    expect(nodes[0]?.data.center).toBe(1);
    expect(fake.state.layouts[0]?.name).toBe("cose");
  });

  it("describes the picture and mentions the table alternative", () => {
    const { getByRole } = render(<GraphCanvas {...props} />);
    expect(getByRole("img").getAttribute("aria-label")).toMatch(
      /2 accounts and 1 transactions.*table/,
    );
  });

  it("runs another layout when it changes, and again on Tidy", () => {
    const { rerender } = render(<GraphCanvas {...props} />);
    const before = fake.state.layouts.length;
    rerender(<GraphCanvas {...props} layout="ring" />);
    expect(fake.state.layouts.at(-1)?.name).toBe("concentric");
    rerender(<GraphCanvas {...props} layout="ring" tidyCount={1} />);
    expect(fake.state.layouts.length).toBeGreaterThan(before + 1);
    rerender(<GraphCanvas {...props} layout="time" />);
    expect(fake.state.layouts.at(-1)?.name).toBe("preset");
  });

  it("reports a click as select and a double click as open", () => {
    render(<GraphCanvas {...props} />);
    fake.state.handlers["tap:node"]?.({ target: { id: () => "B" } });
    fake.state.handlers["dbltap:node"]?.({ target: { id: () => "B" } });
    expect(props.onSelect).toHaveBeenCalledWith("B");
    expect(props.onOpen).toHaveBeenCalledWith("B");
  });

  it("clears the selection when the empty background is clicked", () => {
    render(<GraphCanvas {...props} />);
    const core = fake.create.mock.results[0]?.value;
    fake.state.handlers.tap?.({ target: core });
    expect(props.onSelect).toHaveBeenCalledWith(undefined);
  });

  it("selects the requested account and releases the library on unmount", () => {
    const { unmount } = render(<GraphCanvas {...props} selected="B" />);
    expect(fake.state.selected).toEqual(["B"]);
    unmount();
    expect(fake.state.destroyed).toBe(1);
  });
});
