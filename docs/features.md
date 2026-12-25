# Features

What Graphy does today, grouped by area. Each area lists the requirements it meets and how it behaves. For visual rules, see the [style guide](style-guide.md).

## Mind map

### Nodes

**Requirements:** text nodes for now, with types and components that extend to other kinds of node.

- A new map starts with one selected node, "Central idea".
- Double-click empty canvas to add an unconnected node.
- Click a node to select it. One node or edge is selected at a time.
- Drag a node to move it. Its children stay where they are.
- Delete a node to remove it and its edges. Its children stay, and its parent is selected.
- Nodes have a fixed width. Text wraps and the node grows taller.

### Editing

**Requirements:** double-click a node, or press Enter when it's selected, to edit its content.

- Changes apply as you type. Clicking away keeps them.
- Enter finishes, Shift+Enter adds a line, and Escape restores the previous text.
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

**Requirements:** basic keyboard navigation, including Tab to add a child to the selected node.

| Key                    | Node selected               | Editing                | Nothing selected       |
| ---------------------- | --------------------------- | ---------------------- | ---------------------- |
| Tab                    | Add a child                 | Finish and add a child | Move to the next control |
| Enter                  | Edit                        | Finish                 | –                      |
| Shift+Enter            | Add a sibling               | New line               | –                      |
| Arrow keys             | Select the nearest node that way | Move the cursor   | Pan                    |
| Delete or Backspace    | Delete                      | Delete text            | –                      |
| Escape                 | Deselect                    | Undo this edit         | –                      |

Delete and Escape also work on a selected edge.

## Canvas

**Requirements:** a blank canvas built on HTML-in-Canvas, with zoom, drag and pan.

| Action           | How                                                                      |
| ---------------- | ------------------------------------------------------------------------ |
| Pan              | Scroll, drag the background, middle-drag, Space+drag, or arrow keys with nothing selected |
| Zoom, 10–800%    | Pinch, Ctrl/Cmd+scroll, Ctrl/Cmd and +/−, or the toolbar                  |
| Reset to 100%    | Ctrl/Cmd+0, or click the percentage                                      |

- Node content is real HTML drawn into the canvas, so it stays sharp at any zoom and its controls work.
- A dot grid shows position and scale.
- Needs Chrome 157 or later. Other browsers show a notice.

## Interface

**Requirements:** dark mode, Geist, a Vercel-like style with square corners, and basic control and layout components.

- Dark theme only, with colors and type defined as tokens.
- Controls: Button, Input, Textarea, Select, Checkbox, RadioGroup, Switch, Slider, Field.
- Layout and overlays: Dialog, Sheet, Popover, Menu, Tooltip, Tabs, Card, Separator.
- `/components` shows them all.

## Not supported yet

- Saving: reloading the page starts a new map.
- Undo and redo, including for deleted nodes.
- Selecting several nodes, or moving a whole branch.
- Automatic layout.
- Reattaching an existing edge, or labels on edges.

## Extending the mind map

The code is in [`src/mindmap`](../src/mindmap). A map is plain JSON (`MindMapDocument`), and each node and edge has a `type` that looks up its behavior.

**Add a node type**

1. Add its data shape to `NodeDataMap` in [`types.ts`](../src/mindmap/types.ts).
2. Write a component that shows and edits that data, like [`TextNode.tsx`](../src/mindmap/TextNode.tsx).
3. Add its spec (size, ports, starting data, label, component) in [`node-types.ts`](../src/mindmap/node-types.ts). TypeScript reports an error until you do.

Selection, dragging, ports, Tab and Escape work for every type. New nodes are always text for now: `DEFAULT_NODE_TYPE` in [`MindMap.tsx`](../src/mindmap/MindMap.tsx) sets this, so choosing a type needs its own UI.

**Add connection points:** give the node type its own `ports` list. A port has a position on the node and a direction that edges leave in, so it can go on any side.

**Add an edge type:** extend `EdgeType` in [`types.ts`](../src/mindmap/types.ts) and add its path in [`edge-types.ts`](../src/mindmap/edge-types.ts). Drawing and click detection both use that path.
