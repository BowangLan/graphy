# Nodes

Create, edit, style, move, and delete nodes on your map.

## Creating and managing nodes

- A new map starts with one selected node, "Central idea".
- Double-click empty canvas to add an unconnected node.
- Click a node to select it when nothing else is selected. Its size stays the same, and it's drawn on top of the others.
- Collapsed entity nodes show only their names by default. Open **Edit Entity Type** → **Collapsed Attributes** to choose which properties appear below the name. Missing and blank values are skipped.
- Drag a node to move it. Its children stay where they are unless they're selected too.
- Hover or select a node to reveal its **floating quick-action bar** directly above it (Edit, Unfold/Fold Card, Notes, Add Child, Connect, Duplicate for text notes, and **More Actions**).
- Right-click any node (or multi-selection) to open its **context menu** for authoring, traversal, alignment/distribution, type/color conversion, copying, duplicating, disconnecting edges, or deleting. Align and Distribute work only when the map is arranged freely, not in columns or another view.
- Delete a node to remove it and its edges. Its children stay, and its parent is selected.
- Nodes have a fixed width. Text wraps and the node grows taller.

## Attribute schema

Open **Entity Types**, choose a type, then open **Attributes** → **Add Attribute**. Give the field a name or select an existing property to keep its values. Select a data type and choose **Save**. The field appears on every node of that type when editing and in the sheet, even before anyone fills it in.

- **Text**, **Number**, **Boolean**, and **Date** hold a single value. Numbers support Graphy’s existing formats, including currencies and percentages.
- **Single Choice** and **Multiple Choice** use a list of options, one per line. Choose one value from a menu or check several options. Searching for `Skills="Design"` matches a node that includes Design among other skills.
- **Relationship** fills the field from connected node names. See [Derived attributes](#derived-attributes).

Double-click an entity to edit its fields in schema order. Empty fields appear automatically. Relationship values are read-only. The focus card and full editor follow the same order, with custom properties last.

Every field starts optional. Check **Required** to have Graph Hygiene flag a missing value. You can still create or edit an incomplete node. Required fields have an asterisk in the node editor.

Select a field in **Attributes** to change or remove it. Renaming a manual field moves its values to the new name. Removing the definition keeps those values as custom properties. Use **Add Custom Property** in the node editor for a value specific to one node. On types without a schema, use **Add Property**.

### Graph Hygiene

Open **Graph Hygiene** → **Attributes** to find missing required fields and invalid values, including choices removed from the allowed list. Blank optional fields and custom properties are ignored, regardless of how often other nodes use them. Zero and False count as values. To fill a required relationship, connect a matching named node. Connection checks still run separately.

## Derived attributes

A derived attribute displays the names of directly connected nodes. In **Entity Types**, choose **Person** → **Attributes** → **Add Attribute** and set **Data Type** to **Relationship**. Name the attribute **Company**, choose **Company** as the connected type, and select **Outgoing** for Person → Company. Leave **Any Relationship** selected for unlabeled connections, or choose an existing label such as **WORKS_AT**.

- **Single** shows the first matching name in the order connections were created. Removing that connection reveals the next match.
- **Multiple** shows all matching names in connection order. For example, on **Company** choose **Incoming** from **Person** to list contacts. A query like `Contacts="Marcus Reid"` matches a company even when it has other contacts.
- Blank names are skipped. With no matching names, the field is empty.

Save the rule, then use **Collapsed Attributes** to show it on cards. To change the value, rename a connected node or change its connections. To edit or remove a rule, select it under **Attributes**. Removing a rule leaves the connections intact.

Try both directions in the **CRM & Organization** preset. **Person** has a single **Company**, and **Company** has multiple **Contacts**.

## Collapsed attributes

Checked attributes appear first in display order. Use **Move Up** and **Move Down** to reorder them. Choose a view for each attribute.

- **Row** shows the label and value side by side by default.
- **Badge** shows only the value in a compact badge. Adjacent badges share a line when they fit.
- **Stat** stacks a small label above a compact value. Adjacent stats appear two per row.
- **Text** shows the value alone and wraps longer text.

Uncheck an attribute to hide it. Its view is remembered if you select it again. Clear all checkboxes to show just the name.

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
