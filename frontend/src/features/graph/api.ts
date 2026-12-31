import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, ApiError, unwrap } from "../../api/client";
import type { components } from "../../types/apiSchema";
import type { TimeWindow } from "./window";

export type Graph = components["schemas"]["GraphResponse"];
export type GraphSummary = components["schemas"]["GraphSummaryResponse"];
export type Subgraph = components["schemas"]["SubgraphResponse"];
export type TemporalView = components["schemas"]["TemporalViewResponse"];
export type PathsAnswer = components["schemas"]["PathsResponse"];
export type Reachability = components["schemas"]["ReachabilityResponse"];
export type Bucket = "hour" | "day" | "week" | "month";

/** 4xx answers will not change on retry; anything else gets two more tries. */
const retryUnlessClientError = (count: number, error: unknown) =>
  !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
  count < 2;

const windowQuery = (window: TimeWindow) => ({
  window_start: window.start,
  window_end: window.end,
});
const windowKey = (window: TimeWindow) => [window.start, window.end];

export function useGraph(graphId: string) {
  return useQuery({
    queryKey: ["graph", graphId],
    queryFn: () =>
      unwrap(
        api.GET("/graphs/{graph_id}", {
          params: { path: { graph_id: graphId } },
        }),
      ),
    retry: retryUnlessClientError,
  });
}

/** Whole-graph statistics. Refused for very large graphs, so callers treat an error as optional. */
export function useGraphSummary(graphId: string) {
  return useQuery({
    queryKey: ["graph-summary", graphId],
    queryFn: () =>
      unwrap(
        api.GET("/graphs/{graph_id}/summary", {
          params: { path: { graph_id: graphId } },
        }),
      ),
    retry: retryUnlessClientError,
  });
}

export function useSubgraph(
  graphId: string,
  account: string | undefined,
  hops: number,
  window: TimeWindow,
) {
  return useQuery({
    queryKey: ["subgraph", graphId, account, hops, ...windowKey(window)],
    enabled: account !== undefined && account !== "",
    queryFn: () =>
      unwrap(
        api.GET("/graphs/{graph_id}/subgraph", {
          params: {
            path: { graph_id: graphId },
            query: {
              center_account: account!,
              hop_count: hops,
              maximum_nodes_returned: 300,
              ...windowQuery(window),
            },
          },
        }),
      ),
    retry: retryUnlessClientError,
    placeholderData: keepPreviousData,
  });
}

export function useNodes(graphId: string, page: number, window: TimeWindow) {
  return useQuery({
    queryKey: ["nodes", graphId, page, ...windowKey(window)],
    queryFn: () =>
      unwrap(
        api.GET("/graphs/{graph_id}/nodes", {
          params: {
            path: { graph_id: graphId },
            query: { page_number: page, page_size: 25, ...windowQuery(window) },
          },
        }),
      ),
    retry: retryUnlessClientError,
    placeholderData: keepPreviousData,
  });
}

/** Transactions of one account (either direction), newest page by time order. */
export function useAccountEdges(
  graphId: string,
  account: string | undefined,
  direction: "source_account" | "destination_account",
  page: number,
  window: TimeWindow,
) {
  return useQuery({
    queryKey: [
      "edges",
      graphId,
      account,
      direction,
      page,
      ...windowKey(window),
    ],
    enabled: account !== undefined,
    queryFn: () =>
      unwrap(
        api.GET("/graphs/{graph_id}/edges", {
          params: {
            path: { graph_id: graphId },
            query: {
              page_number: page,
              page_size: 10,
              [direction]: account!,
              ...windowQuery(window),
            },
          },
        }),
      ),
    retry: retryUnlessClientError,
    placeholderData: keepPreviousData,
  });
}

export function useTemporalView(
  graphId: string,
  window: TimeWindow,
  bucket: Bucket,
) {
  return useQuery({
    queryKey: ["temporal", graphId, bucket, ...windowKey(window)],
    enabled: window.start !== undefined && window.end !== undefined,
    queryFn: () =>
      unwrap(
        api.GET("/graphs/{graph_id}/temporal", {
          params: {
            path: { graph_id: graphId },
            query: {
              window_start: window.start!,
              window_end: window.end!,
              bucket,
              maximum_edges_returned: 200,
            },
          },
        }),
      ),
    retry: retryUnlessClientError,
    placeholderData: keepPreviousData,
  });
}

export interface PathSearch {
  from: string;
  to: string;
  mode: "static" | "time_respecting";
  ordering: "strict" | "non_strict";
  kind: "simple" | "walk";
  hops: number;
}

export function usePaths(
  graphId: string,
  search: PathSearch | null,
  window: TimeWindow,
) {
  return useQuery({
    queryKey: ["paths", graphId, search, ...windowKey(window)],
    enabled: search !== null,
    queryFn: () =>
      unwrap(
        api.GET("/graphs/{graph_id}/paths", {
          params: {
            path: { graph_id: graphId },
            query: {
              from_account: search!.from,
              to_account: search!.to,
              temporal_mode: search!.mode,
              ordering: search!.ordering,
              path_kind: search!.kind,
              maximum_hops: search!.hops,
              maximum_paths_returned: 20,
              ...windowQuery(window),
            },
          },
        }),
      ),
    retry: retryUnlessClientError,
  });
}

export interface ReachSearch {
  source: string;
  ordering: "strict" | "non_strict";
}

export function useReachability(
  graphId: string,
  search: ReachSearch | null,
  window: TimeWindow,
) {
  return useQuery({
    queryKey: ["reach", graphId, search, ...windowKey(window)],
    enabled: search !== null,
    queryFn: () =>
      unwrap(
        api.GET("/graphs/{graph_id}/reachability", {
          params: {
            path: { graph_id: graphId },
            query: {
              source_account: search!.source,
              ordering: search!.ordering,
              maximum_accounts_returned: 200,
              ...windowQuery(window),
            },
          },
        }),
      ),
    retry: retryUnlessClientError,
  });
}
