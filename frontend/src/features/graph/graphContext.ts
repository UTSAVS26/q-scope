import { useOutletContext, useParams, useSearchParams } from "react-router";
import type { Graph } from "./api";
import { windowFromSearch, windowToSearch, type TimeWindow } from "./window";

export function useGraphContext() {
  return useOutletContext<{ graph: Graph }>();
}

export function useGraphId(): string {
  return useParams().graphId ?? "";
}

/** The shared time window, kept in the address so a link reproduces the same view. */
export function useWindow(): [TimeWindow, (next: TimeWindow) => void] {
  const [search, setSearch] = useSearchParams();
  const window = windowFromSearch(search);
  return [
    window,
    (next) => setSearch(windowToSearch(next, search), { replace: true }),
  ];
}
