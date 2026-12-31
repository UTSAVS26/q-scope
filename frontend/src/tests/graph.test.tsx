import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { session } from "../api/client";
import { renderApp } from "./renderApp";
import {
  BASE,
  http,
  HttpResponse,
  problem,
  researcher,
  server,
} from "./server";

// The real canvas needs a browser; the wrapper is tested on its own in graphCanvas.test.tsx.
vi.mock("../features/graph/GraphCanvas", () => ({
  GraphCanvas: ({
    graph,
    onSelect,
    onOpen,
  }: {
    graph: { nodes: { id: string }[] };
    onSelect(id: string): void;
    onOpen(id: string): void;
  }) => (
    <div role="img" aria-label="graph canvas">
      {graph.nodes.map((node) => (
        <button
          key={node.id}
          onClick={() => onSelect(node.id)}
          onDoubleClick={() => onOpen(node.id)}
        >
          canvas {node.id}
        </button>
      ))}
    </div>
  ),
}));

const G = "44444444-4444-4444-8444-444444444444";
const DATASET_ID = "22222222-2222-4222-8222-222222222222";

const edge = (
  id: string,
  from: string,
  to: string,
  amount: string,
  currency = "USD",
  at = "2026-01-05T10:00:00Z",
) => ({
  source_transaction_id: id,
  source_account: from,
  destination_account: to,
  amount,
  currency,
  occurred_at: at,
  transaction_type: null,
});
const page = (items: unknown[], total = items.length, size = 25) => ({
  items,
  page: { page_number: 1, page_size: size, total_item_count: total },
});

const graph = {
  graph_id: G,
  dataset_id: DATASET_ID,
  version_number: 2,
  node_count: 3,
  edge_count: 3,
  construction_config: {},
  created_at: "2026-12-01T10:00:00Z",
};
const nodes = [
  { external_account_id: "ACC-1", in_degree: 0, out_degree: 2 },
  { external_account_id: "ACC-2", in_degree: 1, out_degree: 1 },
  { external_account_id: "ACC-3", in_degree: 2, out_degree: 0 },
];
const edges = [
  edge("t1", "ACC-1", "ACC-2", "100", "USD"),
  edge("t2", "ACC-1", "ACC-2", "50.5", "USD"),
  edge("t3", "ACC-2", "ACC-3", "7", "EUR", "2026-01-09T10:00:00Z"),
];

function stubGraph() {
  server.use(
    http.get(`${BASE}/graphs/${G}`, () => HttpResponse.json(graph)),
    http.get(`${BASE}/graphs/${G}/nodes`, () => HttpResponse.json(page(nodes))),
    http.get(`${BASE}/graphs/${G}/subgraph`, () =>
      HttpResponse.json({ nodes, edges, is_truncated: false }),
    ),
    http.get(`${BASE}/graphs/${G}/edges`, () =>
      HttpResponse.json(page(edges.slice(0, 2))),
    ),
  );
}

beforeEach(() => {
  session.set("tok");
  server.use(http.get(`${BASE}/auth/me`, () => HttpResponse.json(researcher)));
  stubGraph();
});

describe("explorer", () => {
  it("offers accounts to start from and opens a neighbourhood", async () => {
    const user = userEvent.setup();
    renderApp(`/graphs/${G}/explore`);

    expect(
      await screen.findByText("Pick an account to start"),
    ).toBeInTheDocument();
    await user.click(
      await screen.findByRole("button", { name: "Explore ACC-2" }),
    );

    expect(
      await screen.findByRole("img", { name: "graph canvas" }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("toolbar", { name: "View options" })).getByText(
        "3 accounts · 3 transactions",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Selected account" }),
    ).toHaveTextContent("ACC-2");
  });

  it("shows totals per currency, never mixed", async () => {
    renderApp(`/graphs/${G}/explore?account=ACC-2&hops=1`);
    const inspector = await screen.findByRole("complementary", {
      name: "Selected account",
    });
    expect(
      within(inspector).getByText(/Sent, within this view/),
    ).toHaveTextContent("7 EUR");
    expect(
      within(inspector).getByText(/Received, within this view/),
    ).toHaveTextContent("150.5 USD");
  });

  it("inspects an account when it is clicked and centres on a double click", async () => {
    const user = userEvent.setup();
    renderApp(`/graphs/${G}/explore?account=ACC-1&hops=1`);
    await user.click(
      await screen.findByRole("button", { name: "canvas ACC-3" }),
    );
    expect(
      screen.getByRole("complementary", { name: "Selected account" }),
    ).toHaveTextContent("ACC-3");
    await user.click(screen.getByRole("button", { name: "Centre here" }));
    expect(await screen.findByLabelText("Account")).toHaveValue("ACC-3");
  });

  it("warns when the neighbourhood was cut short", async () => {
    server.use(
      http.get(`${BASE}/graphs/${G}/subgraph`, () =>
        HttpResponse.json({ nodes, edges, is_truncated: true }),
      ),
    );
    renderApp(`/graphs/${G}/explore?account=ACC-1`);
    expect(
      await screen.findByText(/bigger than can be drawn/),
    ).toBeInTheDocument();
  });

  it("shows the same data as tables", async () => {
    const user = userEvent.setup();
    renderApp(`/graphs/${G}/explore?account=ACC-1`);
    await user.click(
      await screen.findByRole("button", { name: "Show as table" }),
    );
    expect(
      screen.queryByRole("img", { name: "graph canvas" }),
    ).not.toBeInTheDocument();
    const table = screen.getByRole("table", {
      name: "Transactions in this view",
    });
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(within(table).getByText("50.5 USD")).toBeInTheDocument();
  });

  it("explains an account that is not in the graph", async () => {
    server.use(
      http.get(`${BASE}/graphs/${G}/subgraph`, () =>
        problem(404, "RESOURCE_NOT_FOUND", "Account not found"),
      ),
    );
    renderApp(`/graphs/${G}/explore?account=NOPE`);
    expect(
      await screen.findByText(/not in this graph for the chosen time window/),
    ).toBeInTheDocument();
  });

  it("gives advice when the window holds too many transactions", async () => {
    server.use(
      http.get(`${BASE}/graphs/${G}/subgraph`, () =>
        problem(422, "QUERY_LIMIT_EXCEEDED", "Too many transactions"),
      ),
    );
    renderApp(`/graphs/${G}/explore?account=ACC-1`);
    expect(
      await screen.findByText(/Narrow the time window/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Choose a window on the timeline/ }),
    ).toBeInTheDocument();
  });

  it("says when the graph does not exist", async () => {
    server.use(
      http.get(`${BASE}/graphs/${G}`, () =>
        problem(404, "RESOURCE_NOT_FOUND", "Graph not found"),
      ),
    );
    renderApp(`/graphs/${G}/explore`);
    expect(
      await screen.findByText("This graph does not exist."),
    ).toBeInTheDocument();
  });
});

describe("time window", () => {
  it("rejects a start that is not before the end", async () => {
    renderApp(`/graphs/${G}/explore`);
    await screen.findByText("Pick an account to start");
    fireEvent.click(screen.getByText(/Time window:/));
    fireEvent.change(screen.getByLabelText("From (UTC)"), {
      target: { value: "2026-03-02T00:00" },
    });
    fireEvent.change(screen.getByLabelText("Until, not including (UTC)"), {
      target: { value: "2026-03-01T00:00" },
    });
    expect(
      screen.getByText("The start must be before the end."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply window" })).toBeDisabled();
  });

  it("applies a window, shows it, and says every number is limited to it", async () => {
    const user = userEvent.setup();
    renderApp(`/graphs/${G}/explore`);
    await screen.findByText("Pick an account to start");
    fireEvent.click(screen.getByText(/Time window:/));
    fireEvent.change(screen.getByLabelText("From (UTC)"), {
      target: { value: "2026-01-01T00:00" },
    });
    fireEvent.change(screen.getByLabelText("Until, not including (UTC)"), {
      target: { value: "2026-02-01T00:00" },
    });
    await user.click(screen.getByRole("button", { name: "Apply window" }));
    expect(
      await screen.findByText(/2026-01-01 00:00 UTC to 2026-02-01 00:00 UTC/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/counts only transactions inside the time window/),
    ).toBeInTheDocument();
  });
});

describe("timeline", () => {
  const summary = {
    graph_id: G,
    node_count: 3,
    edge_count: 3,
    earliest_transaction_at: "2026-01-05T10:00:00Z",
    latest_transaction_at: "2026-01-09T10:00:00Z",
    weakly_connected_component_count: 1,
    strongly_connected_component_count: 3,
  };
  const temporal = {
    window_start: "2026-01-05T10:00:00Z",
    window_end: "2026-01-09T10:00:00.001Z",
    edge_count_in_window: 3,
    edges,
    is_truncated: false,
    activity_buckets: [
      {
        bucket_start: "2026-01-05T00:00:00Z",
        transaction_count: 2,
        total_amount_by_currency: { USD: "150.5" },
      },
      {
        bucket_start: "2026-01-09T00:00:00Z",
        transaction_count: 1,
        total_amount_by_currency: { EUR: "7" },
      },
    ],
  };

  it("charts the whole graph by default, with totals per currency", async () => {
    server.use(
      http.get(`${BASE}/graphs/${G}/summary`, () => HttpResponse.json(summary)),
      http.get(`${BASE}/graphs/${G}/temporal`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get("window_start")).toBe(
          "2026-01-05T10:00:00Z",
        );
        expect(url.searchParams.get("window_end")).toBe(
          "2026-01-09T10:00:00.001Z",
        );
        return HttpResponse.json(temporal);
      }),
    );
    renderApp(`/graphs/${G}/timeline`);
    expect(await screen.findByText(/3 transactions from/)).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /Transactions per day, 2 bars/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Total in this range/)).toHaveTextContent(
      "7 EUR · 150.5 USD",
    );
    expect(
      screen.getByRole("table", { name: "Transactions in the time window" }),
    ).toBeInTheDocument();
  });

  it("offers the bars as a table and explains the calculation", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${BASE}/graphs/${G}/summary`, () => HttpResponse.json(summary)),
      http.get(`${BASE}/graphs/${G}/temporal`, () =>
        HttpResponse.json(temporal),
      ),
    );
    renderApp(`/graphs/${G}/timeline`);
    await user.click(await screen.findByText("Show the bars as a table"));
    const table = screen.getByRole("table", { name: "Activity per day" });
    expect(within(table).getByText("2026-01-09")).toBeInTheDocument();
    await user.click(screen.getByText("How was this computed?"));
    expect(screen.getByText(/never added together/)).toBeInTheDocument();
  });

  it("replays the activity and reports running totals", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${BASE}/graphs/${G}/summary`, () => HttpResponse.json(summary)),
      http.get(`${BASE}/graphs/${G}/temporal`, () =>
        HttpResponse.json(temporal),
      ),
    );
    renderApp(`/graphs/${G}/timeline`);
    await user.click(await screen.findByRole("button", { name: "Replay" }));
    expect(await screen.findByText(/Up to 2026-01-05/)).toHaveTextContent(
      "2 transactions",
    );
    expect(
      await screen.findByText(/Up to 2026-01-09/, undefined, { timeout: 3000 }),
    ).toHaveTextContent("3 transactions");
  });

  it("warns when more transactions exist than are listed", async () => {
    server.use(
      http.get(`${BASE}/graphs/${G}/summary`, () => HttpResponse.json(summary)),
      http.get(`${BASE}/graphs/${G}/temporal`, () =>
        HttpResponse.json({
          ...temporal,
          edge_count_in_window: 5000,
          is_truncated: true,
        }),
      ),
    );
    renderApp(`/graphs/${G}/timeline`);
    expect(
      await screen.findByText(/Showing the first 3 of 5,000 transactions/),
    ).toBeInTheDocument();
  });

  it("asks for a window when the graph is too large to chart whole", async () => {
    server.use(
      http.get(`${BASE}/graphs/${G}/summary`, () =>
        problem(422, "QUERY_LIMIT_EXCEEDED", "Too many transactions"),
      ),
    );
    renderApp(`/graphs/${G}/timeline`);
    expect(
      await screen.findByText(/too large to chart in one go/),
    ).toBeInTheDocument();
  });

  it("says so when the window has no transactions", async () => {
    server.use(
      http.get(`${BASE}/graphs/${G}/summary`, () => HttpResponse.json(summary)),
      http.get(`${BASE}/graphs/${G}/temporal`, () =>
        HttpResponse.json({
          ...temporal,
          edge_count_in_window: 0,
          edges: [],
          activity_buckets: [],
        }),
      ),
    );
    renderApp(`/graphs/${G}/timeline`);
    expect(
      await screen.findByText("No transactions in this time window."),
    ).toBeInTheDocument();
  });
});

describe("paths", () => {
  const pathEdges = [
    edge("t1", "ACC-1", "ACC-2", "100"),
    edge("t3", "ACC-2", "ACC-3", "7", "EUR"),
  ];

  it("finds paths and explains how they were found", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${BASE}/graphs/${G}/paths`, ({ request }) => {
        const query = new URL(request.url).searchParams;
        expect(query.get("from_account")).toBe("ACC-1");
        expect(query.get("to_account")).toBe("ACC-3");
        expect(query.get("temporal_mode")).toBe("time_respecting");
        expect(query.get("ordering")).toBe("strict");
        expect(query.get("path_kind")).toBe("simple");
        return HttpResponse.json({
          paths: [{ edges: pathEdges }],
          is_truncated: false,
        });
      }),
    );
    renderApp(`/graphs/${G}/paths`);
    await user.type(await screen.findByLabelText("From account"), "ACC-1");
    await user.type(screen.getByLabelText("To account"), "ACC-3");
    await user.click(screen.getByRole("button", { name: "Find paths" }));

    expect(await screen.findByText("1 path found")).toBeInTheDocument();
    const path = screen.getByRole("article", { name: "Path 1" });
    expect(within(path).getByText("7 EUR")).toBeInTheDocument();
    expect(
      screen.getAllByText("How was this computed?").length,
    ).toBeGreaterThan(0);
  });

  it("sends the chosen rules in plain terms", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${BASE}/graphs/${G}/paths`, ({ request }) => {
        const query = new URL(request.url).searchParams;
        expect(query.get("temporal_mode")).toBe("static");
        expect(query.get("path_kind")).toBe("walk");
        expect(query.get("maximum_hops")).toBe("2");
        return HttpResponse.json({ paths: [], is_truncated: false });
      }),
    );
    renderApp(`/graphs/${G}/paths`);
    await user.type(await screen.findByLabelText("From account"), "ACC-1");
    await user.type(screen.getByLabelText("To account"), "ACC-3");
    await user.click(screen.getByLabelText(/Ignore time/));
    await user.click(screen.getByLabelText(/May loop/));
    await user.selectOptions(screen.getByLabelText("Longest path"), "2");
    await user.click(screen.getByRole("button", { name: "Find paths" }));
    expect(await screen.findByText("No path found")).toBeInTheDocument();
  });

  it("warns when more paths exist than are shown", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${BASE}/graphs/${G}/paths`, () =>
        HttpResponse.json({
          paths: [{ edges: pathEdges }],
          is_truncated: true,
        }),
      ),
    );
    renderApp(`/graphs/${G}/paths`);
    await user.type(await screen.findByLabelText("From account"), "ACC-1");
    await user.type(screen.getByLabelText("To account"), "ACC-3");
    await user.click(screen.getByRole("button", { name: "Find paths" }));
    expect(
      await screen.findByText(/More paths exist than are shown/),
    ).toBeInTheDocument();
  });

  it("does not search from an account to itself", async () => {
    const user = userEvent.setup();
    renderApp(`/graphs/${G}/paths`);
    await user.type(await screen.findByLabelText("From account"), "ACC-1");
    await user.type(screen.getByLabelText("To account"), "ACC-1");
    expect(
      screen.getByText("Choose two different accounts."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Find paths" })).toBeDisabled();
  });

  it("explains an unknown account", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${BASE}/graphs/${G}/paths`, () =>
        problem(404, "RESOURCE_NOT_FOUND", "Account not found"),
      ),
    );
    renderApp(`/graphs/${G}/paths`);
    await user.type(await screen.findByLabelText("From account"), "NOPE");
    await user.type(screen.getByLabelText("To account"), "ACC-3");
    await user.click(screen.getByRole("button", { name: "Find paths" }));
    expect(
      await screen.findByText(/not in this graph for the chosen time window/),
    ).toBeInTheDocument();
  });

  it("lists the accounts money could have reached, earliest first", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${BASE}/graphs/${G}/reachability`, () =>
        HttpResponse.json({
          source_account: "ACC-1",
          ordering: "strict",
          is_truncated: false,
          reachable_accounts: [
            { external_account_id: "ACC-1", earliest_arrival_at: null },
            {
              external_account_id: "ACC-2",
              earliest_arrival_at: "2026-01-05T10:00:00Z",
            },
          ],
        }),
      ),
    );
    renderApp(`/graphs/${G}/paths`);
    await user.type(await screen.findByLabelText("Starting account"), "ACC-1");
    await user.click(
      screen.getByRole("button", { name: "Find reachable accounts" }),
    );
    expect(
      await screen.findByText("1 accounts reachable from ACC-1"),
    ).toBeInTheDocument();
    expect(screen.getByText("2026-01-05 10:00 UTC")).toBeInTheDocument();
    expect(screen.getByText("starting account")).toBeInTheDocument();
  });
});

describe("from a dataset", () => {
  it("links a finished import to its graph", async () => {
    server.use(
      http.get(`${BASE}/datasets/${DATASET_ID}`, () =>
        HttpResponse.json({
          dataset_id: DATASET_ID,
          owner_user_id: researcher.user_id,
          name: "payments",
          version_number: 1,
          status: "ready",
          original_file_name: "payments.csv",
          source_file_sha256: null,
          column_mapping: null,
          created_at: "2026-12-01T10:00:00Z",
        }),
      ),
      http.get(`${BASE}/datasets/${DATASET_ID}/jobs`, () =>
        HttpResponse.json(
          page(
            [
              {
                job_id: "33333333-3333-4333-8333-333333333333",
                dataset_id: DATASET_ID,
                status: "succeeded",
                started_at: null,
                finished_at: null,
                total_row_count: 3,
                accepted_transaction_count: 3,
                rejected_row_count: 0,
                validation_errors_truncated: false,
                failure_message: null,
                resulting_graph_id: G,
                created_at: "2026-12-01T10:01:00Z",
              },
            ],
            1,
            1,
          ),
        ),
      ),
    );
    renderApp(`/datasets/${DATASET_ID}`);
    const link = await screen.findByRole("link", { name: "Explore the graph" });
    expect(link).toHaveAttribute("href", `/graphs/${G}/explore`);
  });
});
