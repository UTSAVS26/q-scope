# ADR-0012: The graph explorer draws with Cytoscape.js behind one wrapper component

**Status:** Accepted (M4)

## Context
The explorer shows an account's neighbourhood from the subgraph endpoint: a few hundred accounts and
their directed, parallel transaction edges at most, never the whole dataset (ADR-0011). It needs
click to recentre, dragging, pinning, several layouts (natural, ring, over time), hit testing on
thin parallel edges, and a table showing the same data for people who cannot use a canvas.

Two options were weighed: Cytoscape.js, a maintained graph library with layouts, curved parallel
edges and hit testing built in, and a small custom SVG renderer, which is lighter but means writing
and testing layouts, edge routing and picking ourselves.

## Decision
- Use **Cytoscape.js** as the renderer.
- Keep it behind **one wrapper component** (`GraphCanvas`). The rest of the frontend passes plain
  nodes, edges and callbacks, and never imports the library. Replacing the renderer later touches
  only that component.
- The same data is always available as a **table** next to the canvas, which is the accessible
  alternative. Colour is never the only carrier of meaning.
- The wrapper is tested with a fake graph; the mapping from API responses to nodes and edges is
  unit tested without the library.

## Consequences
- One extra dependency (about 1 MB before compression) loaded only on the explorer route.
- Layouts and parallel edges come from the library instead of project code.
- If profiling shows a bound problem at the largest neighbourhood the API allows, the wrapper
  boundary lets us swap or tune the renderer without changing screens.
