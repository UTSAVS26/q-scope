import cytoscape, { type Core, type LayoutOptions } from "cytoscape";
import { useEffect, useLayoutEffect, useRef } from "react";
import { overTimePositions, type CanvasGraph } from "./graphData";

const MAX_FIT_ZOOM = 1.8;

export type LayoutName = "natural" | "ring" | "time";

interface Props {
  graph: CanvasGraph;
  layout: LayoutName;
  selected: string | undefined;
  /** Accounts the user pinned: a layout never moves them. */
  pinned: ReadonlySet<string>;
  /** Increase to run the current layout again ("Tidy"). */
  tidyCount: number;
  onSelect(account: string | undefined): void;
  /** Double click: make this account the centre of the view. */
  onOpen(account: string): void;
}

/** The only place that knows about Cytoscape.js; the rest of the app passes plain data. */
export function GraphCanvas({
  graph,
  layout,
  selected,
  pinned,
  tidyCount,
  onSelect,
  onOpen,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);
  const callbacks = useRef({ onSelect, onOpen });
  const latest = useRef({ graph, layout, pinned });
  // Keep the refs current before the effects below read them.
  useLayoutEffect(() => {
    callbacks.current = { onSelect, onOpen };
    latest.current = { graph, layout, pinned };
  });

  function runLayout(first: boolean) {
    const core = cy.current;
    if (!core || core.nodes().length === 0) return;
    const held = new Map(
      [...latest.current.pinned].flatMap((id) => {
        const node = core.getElementById(id);
        return node.nonempty() ? [[id, { ...node.position() }] as const] : [];
      }),
    );
    const run = core.layout(
      layoutOptions(latest.current.layout, latest.current.graph, core, first),
    );
    run.one("layoutstop", () => {
      // A small graph should not be blown up to fill the box: cap the zoom, then centre it.
      if (core.zoom() > MAX_FIT_ZOOM) {
        core.zoom(MAX_FIT_ZOOM);
        core.center();
      }
      held.forEach((position, id) =>
        core.getElementById(id).position(position),
      );
    });
    run.run();
  }

  // Create and destroy the Cytoscape instance with the component.
  useEffect(() => {
    const core = cytoscape({
      container: container.current,
      style: stylesheet(),
      minZoom: 0.2,
      maxZoom: 3,
      wheelSensitivity: 0.3,
    });
    core.on("tap", "node", (event) =>
      callbacks.current.onSelect(event.target.id()),
    );
    core.on("dbltap", "node", (event) =>
      callbacks.current.onOpen(event.target.id()),
    );
    core.on("tap", (event) => {
      if (event.target === core) callbacks.current.onSelect(undefined);
    });
    cy.current = core;
    return () => {
      core.destroy();
      cy.current = null;
    };
  }, []);

  // Replace the drawn graph when the data changes.
  useEffect(() => {
    const core = cy.current;
    if (!core) return;
    core.batch(() => {
      core.elements().remove();
      core.add([
        ...graph.nodes.map((node) => ({
          group: "nodes" as const,
          data: {
            id: node.id,
            label: node.label,
            degree: node.inDegree + node.outDegree,
            center: node.isCenter ? 1 : 0,
          },
        })),
        ...graph.edges.map((edge) => ({
          group: "edges" as const,
          data: { id: edge.id, source: edge.source, target: edge.target },
        })),
      ]);
    });
    runLayout(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph]);

  // A different layout, or "Tidy".
  useEffect(() => {
    runLayout(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, tidyCount]);

  useEffect(() => {
    const core = cy.current;
    if (!core) return;
    core.nodes().unselect();
    if (selected) core.getElementById(selected).select();
  }, [selected, graph]);

  useEffect(() => {
    const core = cy.current;
    if (!core) return;
    core.nodes().forEach((node) => {
      if (pinned.has(node.id())) node.addClass("pinned");
      else node.removeClass("pinned");
    });
  }, [pinned, graph]);

  return (
    <div
      ref={container}
      className="canvas"
      role="img"
      aria-label={`Graph of ${graph.nodes.length} accounts and ${graph.edges.length} transactions. The same data is available as a table.`}
    />
  );
}

function layoutOptions(
  name: LayoutName,
  graph: CanvasGraph,
  core: Core,
  first: boolean,
): LayoutOptions {
  const animate = !first;
  if (name === "ring") {
    return {
      name: "concentric",
      concentric: (node) => (node.data("center") ? 1000 : node.data("degree")),
      levelWidth: () => 2,
      minNodeSpacing: 36,
      animate,
      animationDuration: 350,
      padding: 30,
    } as LayoutOptions;
  }
  if (name === "time") {
    const positions = overTimePositions(
      graph,
      Math.max(600, core.width() - 80),
      Math.max(300, core.height() - 80),
    );
    return {
      name: "preset",
      positions,
      fit: true,
      padding: 40,
      animate,
      animationDuration: 350,
    } as LayoutOptions;
  }
  return {
    name: "cose",
    animate: first ? false : "end",
    animationDuration: 400,
    randomize: first,
    fit: true,
    padding: 30,
    idealEdgeLength: () => 150,
    nodeRepulsion: () => 60000,
    nodeOverlap: 40,
    componentSpacing: 120,
  } as LayoutOptions;
}

function stylesheet(): cytoscape.StylesheetJson {
  const css = getComputedStyle(document.documentElement);
  const colour = (name: string, fallback: string) =>
    css.getPropertyValue(name).trim() || fallback;
  const ink = colour("--ink", "#0f172a");
  const muted = colour("--muted", "#5b6674");
  const accent = colour("--accent", "#0b7a5a");
  const surface = colour("--surface", "#ffffff");
  return [
    {
      selector: "node",
      style: {
        "background-color": surface,
        "border-width": 2,
        "border-color": muted,
        label: "data(label)",
        color: ink,
        "font-size": 12,
        "text-valign": "bottom",
        "text-margin-y": 4,
        "text-outline-color": surface,
        "text-outline-width": 2,
        width: "mapData(degree, 0, 30, 26, 52)",
        height: "mapData(degree, 0, 30, 26, 52)",
      },
    },
    {
      selector: "node[center = 1]",
      style: { "background-color": accent, "border-color": accent },
    },
    {
      selector: "node.pinned",
      style: { "border-style": "double", "border-width": 4 },
    },
    {
      selector: "node:selected",
      style: { "border-color": ink, "border-width": 4 },
    },
    {
      selector: "edge",
      style: {
        width: 1.5,
        "line-color": muted,
        "target-arrow-color": muted,
        "target-arrow-shape": "triangle",
        "curve-style": "bezier",
        "control-point-step-size": 22,
        opacity: 0.55,
      },
    },
  ];
}
