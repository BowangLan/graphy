# Layouts

Arrange your map automatically into structured layouts with smooth motion.

A map opens in columns by type with all of it in view, and presets do the same when you choose them.

## Arranging nodes

Click **Arrange** in the top toolbar to preview a layout, then **Apply** to keep it or cancel to go back:

- **Cloud** — packs nodes into a filled circle. Types form rings from the middle out, in the order of the types.
- **Columns by Type** — places one column per entity type, side by side in the order of the types. Text nodes go last.

The map stays centered where it was, and the view moves and zooms out if needed to show all of it. Only positions change.

## Views and your arrangement

Views, the focus layout, unfolded nodes, and inspections such as Trace, Gravity, and Compare only change where nodes are shown. Your own arrangement comes back exactly as you left it. It changes only when you add nodes, drag them on a freely arranged map, or apply **Arrange**.

- In columns and other views the layout decides where nodes go, so a dragged node returns to its place, unless dropping it in another lane or group changes the property it’s sorted by. To arrange nodes freely again, open **Display** and set **Layout** to **Freeform**, or apply **Cloud** from **Arrange**.
- Layouts use only the nodes you can see. Hiding a type or relationship closes its gaps and updates counts and totals.
- An inspection that takes over the canvas hides nodes outside it. The bar at the top shows how many remain, such as **12 of 42 shown**.

## View kinds

The icon in each view’s tab shows its kind: **Graph**, **Table**, **Board**, **Timeline**, or **Matrix**. Hover over a tab to see the kind by name.

- To add a view, open the menu beside the tabs and choose a kind, such as **New Graph View…**.
- To change the kind of a view, open **Display** or click the view’s tab, then choose a **View Kind**. The entity type stays the same, and so does the grouping where the new kind has one. Other settings start fresh.
- The first **Graph** view always stays a graph. Every kind except Graph needs at least one entity type.

**Display** has the rest of a view’s settings, including the entity type of a table and the mode of a matrix (**Card Grid** or **Relation Matrix**).

## Graph layout

In a Graph view, open **Display** and choose a **Layout**. It changes only that view, never your own arrangement:

- **Freeform** — your own arrangement, where you can drag nodes.
- **Columns** — one column per entity type.
- **Cloud** — a filled circle, with types in rings.

Unlike **Layout**, **Arrange** moves the nodes on the map itself.

## Customizing Graph columns

In **Graph**, open **Display** and find **Entity Types**. Use the switch beside a type to hide or show it. Hiding a type never rearranges a map you arranged yourself. Hidden nodes stay in the map, and other saved views keep their own filters.

Click the view name beside a type to choose **List**, **Table**, or **Grid**. You can mix these on one canvas. Click a table column heading to sort, then click again to reverse the order. The table icon or **Open Table** opens the separate saved table.

Use **Group By** in any of the three views to group nodes by a property. Nodes missing a value appear under **Unset**. Choose **None** to turn grouping off or **Default** to follow the entity type’s setting.

Click a column’s type name or count to open **Edit Entity Type**. Set **Default Grouping** here to group that type on Graph and in newly created tables. Existing saved tables keep their own grouping.

## Motion

- Nodes glide to their new places with their edges attached. You can drag a node or move the canvas before they arrive.
- A dragged node stays under the pointer. With snapping turned on in [Settings](settings.md), it glides from one grid point to the next.
- Nothing glides if your system is set to reduce motion.
