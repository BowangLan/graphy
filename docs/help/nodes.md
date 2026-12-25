# Nodes

Create, edit, style, move, and delete nodes on your map.

## Creating and managing nodes

- A new map starts with one selected node, "Central idea".
- Double-click empty canvas to add an unconnected node.
- Click a node to select it when nothing else is selected. Its size stays the same, and it's drawn on top of the others.
- Collapsed entity nodes show only their names by default. In **Edit Entity Type**, select **Collapsed Attributes** to show property values below the name in the order you select them. Nodes skip missing or blank values. Clear all checkboxes to show just the name again.
- Drag a node to move it. Its children stay where they are unless they're selected too.
- Delete a node to remove it and its edges. Its children stay, and its parent is selected.
- Nodes have a fixed width. Text wraps and the node grows taller.

## Color and icon

- Click a node's icon to change its icon and color.
- Choose from three color modes: none, left border, or all borders.
- The icon matches the size of the node's text and takes the node's color. With no color, it's muted.
- There are eight colors and 40 icons. Picking a color on an uncolored node turns on the left border.
- With several nodes selected, a change made from any of them applies to all.
- New nodes start with the text icon, uncolored unless you pick a default color in [Settings](settings.md).

## Editing

- Double-click a node, or press `Space` when it's selected, to edit its content.
- Changes apply as you type. Clicking away keeps them.
- Press `Enter` to finish, and press it again to add a sibling. Press `Shift+Enter` to add a new line, and `Escape` to restore the previous text.
- Press `Tab` to finish and add a child, so you can build a branch without leaving the keyboard.

## Automatic placement

- Children are placed to the right of their parent, and parents added from the left port are placed to the left.
- New children and siblings move down to the first free spot instead of overlapping.
- The canvas pans automatically when a new or newly selected node is out of view.
