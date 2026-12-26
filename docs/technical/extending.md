# Extending the mind map

How to make common additions. For how the parts fit together, see [architecture](architecture.md).

## Add an operation

1. Write a function that returns an `Operation` in [`src/graph/operations`](../../src/graph/operations). An operation is an [Effect](https://effect.website) that takes the current state and returns the next one, or fails with a typed error, which leaves the map as it was. It can build on other operations: `yield* addNode(node)(state)`.
2. If it's in a new file, export that from [`index.ts`](../../src/graph/operations/index.ts).
3. Test it next to the code with `makeTestGraph` from [`testing.ts`](../../src/graph/testing.ts), which supplies predictable IDs and node heights.
4. Call it from a component: `run(ops.yourOperation(...))`, with `run` from `useRun`. The store needs no changes.

## Add a node type

1. Add its data shape to `NodeDataMap` in [`model.ts`](../../src/graph/model.ts).
2. Write a component that shows and edits that data, like [`TextNode.tsx`](../../src/mindmap/nodes/text/TextNode.tsx).
3. Add its spec (size, ports, starting icon and data) in [`node-types.ts`](../../src/graph/node-types.ts), and its label and component in [`node-views.ts`](../../src/mindmap/nodes/node-views.ts). TypeScript reports an error until you do both.

Selection, dragging, ports, color, icon, Tab and Escape work for every type. New nodes are always text for now: `DEFAULT_NODE_TYPE` in [`node-types.ts`](../../src/graph/node-types.ts) sets this, so choosing a type needs its own UI.

## Add connection points

Give the node type its own `ports` list, with at least one input and one output. A port has a role, a position on the node and a direction that edges leave in. Edges always run from an output to an input. Built-in and entity nodes take input on the left and give output on the right.

## Add an edge type

Add it to `EDGE_TYPES` in [`model.ts`](../../src/graph/model.ts), its path in [`edge-types.ts`](../../src/mindmap/edges/edge-types.ts), and its label in [`DisplayPopover.tsx`](../../src/mindmap/toolbar/DisplayPopover.tsx). Drawing and click detection both use that path.

## Add a layout

1. Write a `Layout` in a new file in [`src/graph/layouts`](../../src/graph/layouts). It gets the nodes' sizes grouped by type and returns their positions. Centering the map and animating the move are taken care of.
2. Add it to `LAYOUT_TYPES` and `layouts` in [`index.ts`](../../src/graph/layouts/index.ts). The tests in [`arrange.test.ts`](../../src/graph/operations/arrange.test.ts) run on every layout.
3. Add its label in [`ArrangeMenu.tsx`](../../src/mindmap/toolbar/ArrangeMenu.tsx).

To add a layout for a view or inspection instead, compute its positions in [`stage-layout.ts`](../../src/mindmap/explore/stage-layout.ts) from the filtered document. Never write them to the document; [`architecture.md`](architecture.md#rendering) explains why.

## Add a setting

1. Add its type, default and allowed values in [`settings.ts`](../../src/mindmap/state/settings.ts). Saved values that aren't allowed fall back to the default.
2. Add its control in [`SettingsForm.tsx`](../../src/mindmap/settings/SettingsForm.tsx).
3. Read it with `useSettings` in a component. If an operation needs it, pass it through `getDefaults` in `GraphEnvironment`.

## Add a preset

Write its document in a new file in [`src/graph/presets`](../../src/graph/presets), then add it to `GRAPH_PRESETS` in [`index.ts`](../../src/graph/presets/index.ts).

## Swap the icon library

Change [`src/icons/library.ts`](../../src/icons/library.ts), the only file that imports it. It maps our icon names to the library's components, and TypeScript reports any that are missing. Maps store our names, so they keep working.

## Add an icon

Add a name and label in [`src/icons/names.ts`](../../src/icons/names.ts), then its drawing in `library.ts`.

## Add a node color

Add it to `NODE_COLORS` in [`model.ts`](../../src/graph/model.ts) and a matching `--color-node-*` token in [`index.css`](../../src/index.css).

## Customize interaction sounds

Map each Graphy interaction to a [Ruido](https://ruido.ana.sh/) built-in cue in [preferences.ts](../../src/mindmap/sounds/preferences.ts). Add its key to a group in [SoundSettings.tsx](../../src/mindmap/settings/SoundSettings.tsx) and call `playSound` at the interaction. The default Glass theme supplies the sounds. Hover uses a quieter cue with its own cooldown so it never suppresses the next click.
