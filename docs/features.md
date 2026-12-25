# Features

What Graphy does today for the people using it, grouped by area. Each area lists the requirements it meets and how it behaves. For how it's built, see [architecture](architecture.md).

## Mind map

### Nodes

**Requirements:** text nodes for now, with other kinds to come.

- A new map starts with one selected node, "Central idea".
- Double-click empty canvas to add an unconnected node.
- Click a node to select it when nothing else is selected. Its size stays the same, and it's drawn on top of the others.
- An entity node shows only its name. Edit it to see its type, and see and change its properties.
- Drag a node to move it. Its children stay where they are unless they're selected too.
- Delete a node to remove it and its edges. Its children stay, and its parent is selected.
- Nodes have a fixed width. Text wraps and the node grows taller.

### Color and icon

**Requirements:** three color modes per node, and an icon on every node that can be changed by clicking it.

- Click a node's icon to change its icon and color.
- Color modes: none, left border, or all borders.
- The icon is the same size as the node's text and takes the node's color. With no color it's muted.
- There are eight colors and 40 icons. Picking a color on an uncolored node turns on the left border.
- With several nodes selected, a change made from any of them applies to all.
- New nodes start with the text icon, uncolored unless you pick a color in [settings](#settings).

### Selecting several nodes

**Requirements:** dragging on the canvas selects multiple nodes.

- Drag empty canvas to draw a box. Every node it touches is selected as you drag.
- Drawing a box never starts the focus layout, whatever the settings, even if it selects one node. Click the node to focus it.
- Hold Shift, Ctrl or Cmd while dragging to add to the selection, or while clicking a node to add or remove it.
- Ctrl/Cmd+A selects every node.
- Drag any selected node to move them all. Delete removes them all.
- With something selected, clicking anything outside it (another node, an edge or empty canvas) only clears the selection. Click again to select. This applies to a selected edge too.
- Click a node in a group to select only that node.
- Dragging a node outside the selection also clears it, and moves only that node without selecting it.
- Tab, Enter and Space need a single node, so they do nothing with several selected. Arrow keys continue from the latest one.
- Edges are selected one at a time, by clicking with nothing else selected.

### Editing

**Requirements:** double-click a node, or press Space when it's selected, to edit its content.

- Changes apply as you type. Clicking away keeps them.
- Enter finishes, and pressing it again adds a sibling. Shift+Enter adds a line, and Escape restores the previous text.
- Tab finishes and adds a child, so you can build a branch without leaving the keyboard.

### Connecting nodes

**Requirements:** basic interactions for connecting nodes. Two connection points per node for now.

- Each node has a port on its left and right sides, shown when you hover or select it.
- Edges leave from the right side of a node (its output) and arrive on the left side of another (its input). This holds wherever the nodes are. To reach a node above, below or behind, curved and elbow edges loop around through the space between nodes.
- Drag from a port to another node to connect them. From the right the other node becomes a child, and from the left a parent.
- Drag from a port to empty canvas to create a connected node there.
- Click the right port to add a child, or the left one to add a parent.
- Press Escape while dragging to cancel.
- Hover or select a node to highlight its edges, with dashes flowing from output to input. Hover an edge to highlight only that one. Highlighting never moves an edge.
- Hold X for the X-Ray Aperture, a box around the pointer that lifts every edge passing through it and every edge of the nodes it touches. While it's open, hovering doesn't highlight anything, and lifted and selected edges look the same: solid lines in their nodes' colors, or the foreground color where a node has none. Its frame is drawn above the nodes.
- With nothing selected, click an edge to select it, then press Delete to remove it.
- Two nodes can share only one edge, and a node can't connect to itself.
- A node can have several parents. Where one parent matters, such as adding a sibling, the oldest edge wins.

### Placing new nodes

- Children go to the right of their parent, and parents added from the left port go to the left.
- New children and siblings move down to the first free spot instead of overlapping.
- The canvas pans when a new or newly selected node is out of view.

### Layouts

**Requirements:** arrange all nodes in a round cloud, or in tight columns by entity type. Nodes animate when they're moved.

A map opens in columns by type, with all of it in view. So does a preset when you choose it.

Click **Layout** in the top toolbar to arrange every node:

- Cloud: packed into a filled circle. Types form rings from the middle out, in the order of the types.
- Columns by Type: one column per entity type, side by side in the order of the types. Text nodes go last.
- The map stays centered where it was, and the view moves and zooms out if needed to show all of it.
- Only positions change.
- Nodes glide to their new places with their edges attached. You can drag a node or move the canvas before they arrive.
- A dragged node stays under the pointer. With snapping on, it glides from one grid point to the next.
- Nothing glides if your system is set to reduce motion.

### Keyboard

**Requirements:** basic keyboard navigation, with Tab to add a child to the selected node, Enter to add a sibling, and Space to edit.

| Key                    | Node selected               | Editing                | Nothing selected       |
| ---------------------- | --------------------------- | ---------------------- | ---------------------- |
| Tab                    | Add a child                 | Finish and add a child | Move to the next control |
| Enter                  | Add a sibling               | Finish                 | –                      |
| Ctrl/Cmd+Enter         | Start or leave the focus layout | Finish             | –                      |
| Space (tap)            | Edit                        | Type a space           | –                      |
| Shift+Enter            | –                           | New line               | –                      |
| Arrow keys             | Select the nearest node that way | Move the cursor   | Pan                    |
| Delete or Backspace    | Delete                      | Delete text            | –                      |
| Escape                 | Deselect                    | Undo this edit         | –                      |

To see these in the app, press ? or click the keyboard button in the bottom-right toolbar.

Delete and Escape also work on a selected edge.

- Adding a sibling to a node without a parent adds another unconnected node below it.
- Ctrl/Cmd+Enter works when the focus node behavior is Highlight, with one node selected. The focus layout follows the arrow keys and nodes you add. Press it again or press Escape to go back to the earlier layout with the node still selected; another Escape deselects it. Clicking another node or empty canvas also goes back. It does nothing while an explore mode or an unfolded card is open.
- Holding Space and dragging pans, with or without a node selected. Only a tap starts editing.

## Canvas

**Requirements:** a blank canvas with zoom, drag and pan.

| Action           | How                                                                      |
| ---------------- | ------------------------------------------------------------------------ |
| Pan              | Scroll (Shift+scroll if scrolling is set to zoom), middle-drag, Space+drag, two-finger drag on touch, or arrow keys with nothing selected |
| Zoom, 10–800%    | Pinch, Ctrl/Cmd+scroll, Ctrl/Cmd and +/−, or the toolbar                  |
| Reset to 100%    | Ctrl/Cmd+0, or click the percentage                                      |

- Nodes stay sharp at any zoom, and the controls in them work.
- A grid shows position and scale.
- Needs Chrome 157 or later. Other browsers show a notice.

## Settings

**Requirements:** a basic set of preferences.

Click the settings button in the bottom-right toolbar, or press Ctrl/Cmd+, when you aren't editing text.

| Setting             | Choices                                              | Default   |
| ------------------- | ---------------------------------------------------- | --------- |
| Grid                | Dots, lines or none                                  | Dots      |
| Snap to grid        | On or off                                            | Off       |
| Scroll to           | Pan or zoom                                          | Pan       |
| Edge shape          | Curved, organic, arc, straight, smooth step or elbow | Curved    |
| New node color      | None, or one of the eight colors                     | None      |
| Focus node behavior | Highlight or focus layout                            | Highlight |
| Hide other nodes    | On or off (in focus layout)                          | Off       |
| Expand focused node | On or off (in focus layout)                          | Off       |

- Changes apply right away and are saved in this browser. They aren't part of a map.
- Snapping applies while dragging, to the top-left corner of the node you drag. It works with the grid hidden, and other selected nodes keep their distance from it.
- The connection line setting changes every connection, not only new ones.
- A new node color shows as a left border. Existing nodes keep their color.

## Interface

**Requirements:** dark mode, and a Vercel-like style with square corners.

- Dark theme only.

## Not supported yet

- Saving: reloading the page starts a new map.
- Undo and redo, including for deleted nodes.
- Selecting or moving a whole branch at once.
- Keeping a layout up to date as nodes are added or changed.
- Reattaching an existing edge, or labels on edges.
