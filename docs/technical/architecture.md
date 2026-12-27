# Architecture

How the code is organized and why. To add something, see [extending the mind map](extending.md). For product requirements, see [requirements](requirements.md); for user-facing behavior, see the [help docs](../help/README.md).

## Requirements

- Node types and their components extend to kinds of node beyond text.
- Connection points extend to custom ones.
- The icon library can be swapped.
- The canvas is built on HTML-in-Canvas.
- The graph engine can be tested on its own, and stays easy to maintain as operations are added.
- The interface uses Geist and a shared set of basic control and layout components.

## Parts

| Folder | What it does |
| ------ | ------------ |
| [`src/graph`](../../src/graph) | The engine: the data model, layout and every operation |
| [`src/mindmap`](../../src/mindmap) | The mind map UI: turns input into operations and draws the result |
| [`src/canvas`](../../src/canvas) | A general canvas with pan, zoom, dragging and box selection. Knows nothing about mind maps |
| [`src/icons`](../../src/icons) | Our icon names, and the library that draws them |
| [`src/showcase`](../../src/showcase) | The `/components` page |
| [`src/hooks`](../../src/hooks) | Hooks shared by the canvas and the mind map |
| [`src/components/ui`](../../src/components/ui) | Shared components, covered in the [style guide](style-guide.md) |

The engine has no React, Zustand or browser code, which the linter enforces, so its tests run on their own.

A `.tsx` file holds one component. The exception is [`icons.tsx`](../../src/components/ui/icons.tsx), a set of small drawings. Logic that isn't markup goes in a hook or a plain function next to it.

Inside `src/mindmap`, [`MindMap`](../../src/mindmap/MindMap.tsx) creates the store, [`MindMapWorkspace`](../../src/mindmap/MindMapWorkspace.tsx) lays out the UI, and [`MindMapCanvas`](../../src/mindmap/MindMapCanvas.tsx) connects the map to the canvas. The folders hold one feature each: `nodes`, `edges`, `appearance`, `entity-types`, `toolbar`, `settings`, `shortcuts`, and `state` for the stores.

## Data

A map is plain JSON (`MindMapDocument` in [`model.ts`](../../src/graph/model.ts)). Each node and edge has a `type` that looks up its behavior.

Each entity type can declare an [attribute schema](../help/nodes.md#attribute-schema) in `EntityTypeConfig.attributes`. The [schema utilities](../../src/graph/attributes.ts) read older relationship-only definitions, validate typed values, and encode multiple choices as comma-separated strings with CSV quoting. Required defaults to false. Hygiene checks declared fields, including [derived attributes](../help/nodes.md#derived-attributes). The map store runs operations on `sourceDocument`, which contains the rules and manually entered data. [The projection](../../src/graph/derived-attributes.ts) supplies `graph.document` for rendering and queries. Its read-only properties carry individual names in `derivedValues` and a joined string for existing views. Use `sourceDocument` for serialization and `getEditablePropertyStats` for data-entry suggestions.

[Property edits](../../src/graph/operations/properties.ts) share one plan across cell and batch editors, Group drop previews and graph operations. Validate the whole selection before writing. Unchanged legacy values can stay, and relationship attributes remain read-only. Operations recheck the plan against the source document.

## State

- A [Zustand](https://zustand.docs.pmnd.rs) store per map holds the document, the selection and the current edit ([`store.ts`](../../src/mindmap/state/store.ts)). Components read it with `useGraph` and change it with `run` from `useRun`.
- Every change is an operation: an [Effect](https://effect.website) that takes the current state and returns the next one. If it fails, it gives a typed error and the map stays as it was.
- Anything an operation needs from outside, such as new IDs or rendered heights, comes from `GraphEnvironment` in [`operation.ts`](../../src/graph/operation.ts). Tests supply predictable values.
- Settings are a separate store ([`settings.ts`](../../src/mindmap/state/settings.ts)) saved in the browser. The engine gets the ones it needs, such as the color of new nodes, through `GraphEnvironment`.
- Short-lived UI state, such as the camera, an edge being dragged or a node on its way to a new place, stays in the components.

## Rendering

The document changes on every pointer move while dragging, so components are split and memoized to keep that cheap:

- Components read the smallest piece of state they need, as close as possible to where it's used. `MindMapWorkspace` never reads nodes or the selection.
- The canvas re-renders an item only when its object changes, so operations must keep the same object for nodes they don't touch. Keep `renderItem` stable too.
- `NodeView` takes a node's `type`, `data` and `appearance` rather than the node, so moving a node doesn't re-render it.
- Pass memoized components functions that keep their identity: `useCallback`, or [`useEventCallback`](../../src/hooks/use-event-callback.ts) for a handler that needs the latest props. Handlers read current state from the store when they run.
- A node's `x` and `y` in the document are the user's own arrangement. Only creating nodes, dragging on a freely arranged map, and applying **Arrange** (`shiftLayout` in [`layout-shift.ts`](../../src/graph/operations/layout-shift.ts)) write them. Views, the focus layout, unfolding and inspections are computed while rendering and overlaid by `placeNodes` in [`placement.ts`](../../src/graph/placement.ts).
- All node-grouping layouts (Entity-Type columns, Property/Timeline lanes, 2D Card-Grid Matrix, single-type Tables, and manual Freeform Frames) emit normalized `GroupContainer` models from [`groups.ts`](../../src/graph/layouts/groups.ts) and render through a single world-chrome container renderer in [`draw-world-chrome.ts`](../../src/mindmap/overlays/draw-world-chrome.ts). Per-view `groupOffsets`, `freeNodeOffsets`, `groupItemStyles`, `subGroupBy`, and `sort` live on `SavedView.grouping` in [`explore.ts`](../../src/mindmap/state/explore.ts), so dragging Group containers or arranging items inside a `Free` Group never mutates canonical `node.x/y`.
- Graph columns store Item Style on the column. Other Groups use `groupItemStyles`. Use `resolveGraphColumn` for the effective style and grouping in controls, summaries, layout and framing. An explicit null disables grouping.
- [Group drops](../../src/mindmap/explore/group-drop.ts) resolve the deepest hit against the visible selection for both preview and release. A successful assignment clears Free offsets only for changed nodes under their original top-level Groups.
- World-handle container dragging is handled in [`use-canvas-pointer.ts`](../../src/canvas/hooks/use-canvas-pointer.ts) before marquee selection and registers Group headers via [`hit-registry.ts`](../../src/mindmap/overlays/hit-registry.ts).
- Unshown 1-hop neighbors of a single selected node are projected transiently as floating satellite cards (incoming left, outgoing right, with walk-in-place focus) via `computeFloatingSatellites` in [`groups.ts`](../../src/graph/layouts/groups.ts) and [`use-explore-controller.ts`](../../src/mindmap/hooks/use-explore-controller.ts).
- Tab-like Group navigation lives in [`GroupRail.tsx`](../../src/mindmap/explore/GroupRail.tsx) and [`group-rail.ts`](../../src/mindmap/explore/group-rail.ts), framing Groups via `fitReadable` in [`camera.ts`](../../src/canvas/camera.ts).
- [`useExploreController`](../../src/mindmap/hooks/use-explore-controller.ts) places nodes once per render, in this order of precedence: drag, unfold, staged inspection, view layout, document. Anything that reads geometry (drawing, hit tests, edges, fitting) uses its `placedNodes` or `placedById`, never the document's coordinates.
- A Graph view's `layout` picks between the document's positions (`'freeform'`) and the computed `'columns'` and `'cloud'`. Read it with `resolveGraphLayout` in [`explore.ts`](../../src/mindmap/state/explore.ts), as an unset layout depends on whether anything is grouped. Changing a view's kind or matrix mode goes through [`view-kinds.ts`](../../src/mindmap/toolbar/view-kinds.ts).
- Filters apply before layout: `scopeDocument` drops hidden nodes and edges, and layouts, counts and rollups all take the result. Never lay out the whole document and hide nodes afterwards.
- The canvas gets nodes at their target places. `dragOverrides` pins dragged nodes to the pointer without a spring. A single centralized spring-physics engine ([`motion.ts`](../../src/canvas/motion.ts) and [`spring.ts`](../../src/canvas/spring.ts)) animates both nodes and the camera together in lockstep, so anything that moves a node or frames the view is animated with velocity continuity. Drawing code gets current positions from `getPosition`.
- Values that change every frame, such as the camera or the dash animation, live in refs.

## Canvas

Node content is real HTML drawn into the canvas with the [HTML-in-Canvas API](https://developer.chrome.com/docs/web-platform/html-in-canvas). That keeps it sharp at any zoom and its controls working, but needs Chrome 157 or later.
