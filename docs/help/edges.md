# Connecting nodes

Connect nodes with directed edges, inspect connections on hover, and peek through dense areas with the X-Ray Aperture.

## Ports and edges

- Each node has a port on its left and right sides, shown when you hover or select it.
- Edges leave from the right side of a node (its output) and arrive on the left side of another (its input). This holds wherever the nodes are. To reach a node above, below, or behind, curved and elbow edges loop around through the space between nodes.
- Drag from a port to another node to connect them. From the right port, the other node becomes a child; from the left port, it becomes a parent.
- Drag from a port to empty canvas to create a connected node there.
- Click the right port to add a child, or the left port to add a parent.
- Press `Escape` while dragging to cancel.
- With nothing selected, click an edge to select it, then press `Delete` or `Backspace` to remove it.
- Right-click any edge (or a relation row inside an unfolded focus card) to open the **edge context menu**: edit or clear its relationship label at the cursor, reverse its direction, select its source/target/both endpoints, filter by its relation verb, switch edge shapes, or delete it.
- Two nodes can share only one edge, and a node can't connect to itself.
- A node can have several parents. Where one parent matters, such as adding a sibling, the oldest edge wins.

## Highlighting and X-Ray Aperture

- Hover or select a node to highlight its edges, with dashes flowing from output to input. Hover an edge to highlight only that one. Highlighting never moves an edge.
- Hold `X` to open the **X-Ray Aperture**, a box around the pointer that lifts every edge passing through it and every edge of the nodes it touches. While it's open, hovering doesn't highlight anything, and lifted and selected edges look the same: solid lines in their nodes' colors, or the foreground color where a node has none. Its frame is drawn above the nodes.
