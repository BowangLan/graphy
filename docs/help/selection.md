# Selecting nodes and edges

Select single items or groups of nodes to move, style, or delete them together.

## Selecting multiple nodes

- Drag empty canvas to draw a selection box. Every node it touches is selected as you drag.
- Drawing a box never starts the focus layout, whatever your [Settings](settings.md), even if it selects a single node. Click the node to focus it.
- Hold `Shift`, `Ctrl`, or `Cmd` while dragging to add to the selection, or while clicking a node to add or remove it.
- Press `Ctrl/Cmd+A` to select every visible node. Hidden nodes are left out.
- Drag any selected node to move them all. Press `Delete` or `Backspace` to remove them all.

## Clearing and changing selection

- With something selected, clicking anything outside it (another node, an edge, or empty canvas) only clears the selection. Click again to select. This applies to a selected edge too.
- Click a node in a group to select only that node.
- Dragging a node outside the selection also clears it, and moves only that node without selecting it.

## Keyboard and edges

- `Tab`, `Enter`, and `Space` act on a single node, so they do nothing with several nodes selected. Arrow keys continue from the latest selected node.
- Edges are selected one at a time, by clicking with nothing else selected.
