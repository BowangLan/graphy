# Features

What Graphy does today, grouped by area. Each area lists the requirements it meets and how it behaves. For visual rules, see the [style guide](style-guide.md).

## Mind map

### Nodes

**Requirements:** text nodes for now, with types and components that extend to other kinds of node.

- A new map starts with one selected node, "Central idea".
- Double-click empty canvas to add an unconnected node.
- Click a node to select it.
- Drag a node to move it. Its children stay where they are unless they're selected too.
- Delete a node to remove it and its edges. Its children stay, and its parent is selected.
- Nodes have a fixed width. Text wraps and the node grows taller.

### Color and icon

**Requirements:** three color modes per node, and an icon on every node that can be changed by clicking it. The icon library can be swapped.

- Click a node's icon to change its icon and color.
- Color modes: none, left border, or all borders.
- The icon is the same size as the node's text and takes the node's color. With no color it's muted.
- There are eight colors and 40 icons. Picking a color on an uncolored node turns on the left border.
- With several nodes selected, a change made from any of them applies to all.
- New nodes start uncolored, with the text icon.

### Selecting several nodes

**Requirements:** dragging on the canvas selects multiple nodes.

- Drag empty canvas to draw a box. Every node it touches is selected as you drag.
- Hold Shift, Ctrl or Cmd while dragging to add to the selection, or while clicking a node to add or remove it.
- Ctrl/Cmd+A selects every node.
- Drag any selected node to move them all. Delete removes them all.
- Click one node, or empty canvas, to go back to a single or empty selection.
- Tab, Enter and Space need a single node, so they do nothing with several selected. Arrow keys continue from the latest one.
- Edges are selected one at a time, by clicking.

### Editing

**Requirements:** double-click a node, or press Space when it's selected, to edit its content.

- Changes apply as you type. Clicking away keeps them.
- Enter finishes, and pressing it again adds a sibling. Shift+Enter adds a line, and Escape restores the previous text.
- Tab finishes and adds a child, so you can build a branch without leaving the keyboard.

### Connecting nodes

**Requirements:** basic interactions for connecting nodes. Two connection points per node for now, extensible to custom ones.

- Each node has a port on its left and right sides, shown when you hover or select it.
- Drag from a port to another node to connect them. The node you drag from is the parent.
- Drag from a port to empty canvas to create a connected node there.
- Click a port to add a child on that side.
- Press Escape while dragging to cancel.
- Click an edge to select it, then press Delete to remove it.
- Two nodes can share only one edge, and a node can't connect to itself.
- A node can have several parents. Where one parent matters, such as adding a sibling, the oldest edge wins.

### Placing new nodes

- Children grow away from their parent's own parent: rightward on the right side of the map, leftward on the left.
- New children and siblings move down to the first free spot instead of overlapping.
- The canvas pans when a new or newly selected node is out of view.

### Keyboard

**Requirements:** basic keyboard navigation, with Tab to add a child to the selected node, Enter to add a sibling, and Space to edit.

| Key                    | Node selected               | Editing                | Nothing selected       |
| ---------------------- | --------------------------- | ---------------------- | ---------------------- |
| Tab                    | Add a child                 | Finish and add a child | Move to the next control |
| Enter                  | Add a sibling               | Finish                 | –                      |
| Space (tap)            | Edit                        | Type a space           | –                      |
| Shift+Enter            | –                           | New line               | –                      |
| Arrow keys             | Select the nearest node that way | Move the cursor   | Pan                    |
| Delete or Backspace    | Delete                      | Delete text            | –                      |
| Escape                 | Deselect                    | Undo this edit         | –                      |

To see these in the app, press ? or click the keyboard button in the bottom-right toolbar.

Delete and Escape also work on a selected edge.

- Adding a sibling to a node without a parent adds another unconnected node below it.
- Holding Space and dragging pans, with or without a node selected. Only a tap starts editing.

## Canvas

**Requirements:** a blank canvas built on HTML-in-Canvas, with zoom, drag and pan.

| Action           | How                                                                      |
| ---------------- | ------------------------------------------------------------------------ |
| Pan              | Scroll, middle-drag, Space+drag, two-finger drag on touch, or arrow keys with nothing selected |
| Zoom, 10–800%    | Pinch, Ctrl/Cmd+scroll, Ctrl/Cmd and +/−, or the toolbar                  |
| Reset to 100%    | Ctrl/Cmd+0, or click the percentage                                      |

- Node content is real HTML drawn into the canvas, so it stays sharp at any zoom and its controls work.
- A dot grid shows position and scale.
- Needs Chrome 157 or later. Other browsers show a notice.

## Interface

**Requirements:** dark mode, Geist, a Vercel-like style with square corners, and basic control and layout components.

- Dark theme only, with colors and type defined as tokens.
- Controls: Button, Input, Textarea, Select, Checkbox, RadioGroup, ChoiceGroup, Switch, Slider, Field.
- Layout and overlays: Dialog, Sheet, Popover, Menu, Tooltip, Tabs, Card, Separator, Kbd.
- `/components` shows them all.

## Not supported yet

- Saving: reloading the page starts a new map.
- Undo and redo, including for deleted nodes.
- Selecting or moving a whole branch at once.
- Automatic layout.
- Reattaching an existing edge, or labels on edges.

## Extending the mind map

A map is plain JSON (`MindMapDocument`), and each node and edge has a `type` that looks up its behavior. The code has two parts:

- [`src/graph`](../src/graph) is the engine: the data model, layout and every operation. It has no React, Zustand or browser code, which the linter enforces, so its tests run on their own.
- [`src/mindmap`](../src/mindmap) is the UI. It turns input into operations and draws the result. A [Zustand](https://zustand.docs.pmnd.rs) store per map holds the current state ([`store.ts`](../src/mindmap/store.ts)).

**Add an operation**

1. Write a function that returns an `Operation` in [`src/graph/operations`](../src/graph/operations). An operation is an [Effect](https://effect.website) that takes the current state and returns the next one, or fails with a typed error, which leaves the map as it was. It can build on other operations: `yield* addNode(node)(state)`.
2. If it's in a new file, export that from [`index.ts`](../src/graph/operations/index.ts).
3. Test it next to the code with `makeTestGraph` from [`testing.ts`](../src/graph/testing.ts), which supplies predictable IDs and node heights.
4. Call it from a component: `run(ops.yourOperation(...))`, with `run` from `useRun`. The store needs no changes.

Anything an operation needs from outside, such as new IDs or rendered heights, comes from `GraphEnvironment` in [`operation.ts`](../src/graph/operation.ts).

**Add a node type**

1. Add its data shape to `NodeDataMap` in [`model.ts`](../src/graph/model.ts).
2. Write a component that shows and edits that data, like [`TextNode.tsx`](../src/mindmap/TextNode.tsx).
3. Add its spec (size, ports, starting icon and data) in [`node-types.ts`](../src/graph/node-types.ts), and its label and component in [`node-views.ts`](../src/mindmap/node-views.ts). TypeScript reports an error until you do both.

Selection, dragging, ports, color, icon, Tab and Escape work for every type. New nodes are always text for now: `DEFAULT_NODE_TYPE` in [`node-types.ts`](../src/graph/node-types.ts) sets this, so choosing a type needs its own UI.

**Add connection points:** give the node type its own `ports` list. A port has a position on the node and a direction that edges leave in, so it can go on any side.

**Add an edge type:** extend `EdgeType` in [`model.ts`](../src/graph/model.ts) and add its path in [`edge-types.ts`](../src/mindmap/edge-types.ts). Drawing and click detection both use that path.

**Swap the icon library:** change [`src/icons/library.ts`](../src/icons/library.ts), the only file that imports it. It maps our icon names to the library's components, and TypeScript reports any that are missing. Maps store our names, so they keep working.

**Add an icon:** add a name and label in [`src/icons/names.ts`](../src/icons/names.ts), then its drawing in `library.ts`.

**Add a node color:** add it to `NODE_COLORS` in [`model.ts`](../src/graph/model.ts) and a matching `--color-node-*` token in [`index.css`](../src/index.css).
