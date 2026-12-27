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

Use **Group By** in any of the three views to group nodes by a property. Nodes missing a value appear under **Unset**. Choose **None** to turn grouping off or **Default** to inherit the view’s **Sub-Group By** setting. If the view has no setting, the entity type’s default applies.

Click a column’s type name or count to open **Edit Entity Type**. Set **Default Grouping** here to group that type on Graph and in newly created tables. Existing saved tables keep their own grouping.

## Unified Group containers

Every grouped view — Entity Type columns, Property lanes (Board), Chronological buckets (Timeline, with upper citation arcs), 2D Grid Matrix columns/cells, single-type Tables, and manual Freeform Frames — shares one monochrome **Group** container grammar:

- Each Group displays a bordered frame and header bar with a drag grip (`⋮⋮`), `LABEL · COUNT · OPTIONAL SUMMARY`, a **More** (`⋯`) dropdown menu containing the **View Mode** submenu (**List** | **Grid** | **Table** | **Free**) and Group actions, and a **Tidy** button whenever the Group or its Free items have been moved.
- **Sub-Group By** nests sub-groups inside any primary Group using the exact same container grammar.
- **Relation Matrix** (`Row Type × Col Type`) remains the dedicated edge-grid view where nodes form axes and cells represent relationships.

## Unified Display controls

Open **Display** on any view to configure the same orthogonal controls:

- **Group By** — **None** (Freeform + optional manual **Frames** or **Cloud**), **Entity Type**, **Property** (Board or Timeline with optional **Timeline Arcs & Ruler**), **2D Grid** (`Columns × Rows`), or **Relations** (Relation Matrix).
- **Scope** — show all entity types (with per-type visibility switches) or scope to a single entity type.
- **Sub-Group By** — partition items inside every primary Group by any property.
- **Item Style** — **List**, **Grid**, **Table**, or **Free** view-wide, or overridden per Group from any Group header, plus **Sort By** and **Sort Direction**. Changing the view-wide style clears individual style overrides and keeps sorting, grouping and saved positions.
- **Tidy View** — resets all dragged Group offsets and Free-mode node offsets back into clean auto-alignment.

## Dragging Groups and nodes

Two rules apply uniformly across every view:

1. **Every Group is draggable.** Drag any Group by its header or grip (`⋮⋮`) to reposition the Group and all of its member nodes live in 2D. Offsets are stored per view and never overwrite your Freeform arrangement. Press `Escape` mid-drag to cancel, or click **Tidy** to snap back.
2. **Nodes inside Groups stay tidy by default.** Inside **List**, **Grid**, and **Table** Groups, nodes stay locked to their layout. Free 2D node dragging applies only to ungrouped Freeform nodes or inside a Group explicitly set to **Free** (stored as group-local offsets so moving the Group carries its nodes). Dragging a node into another writable Property, Timeline, Sub-Group, or 2D Grid target highlights the target with a preview badge (such as `Stage → Won`) and updates the property atomically; dropping on an invalid target springs back cleanly.

When dragging a selection, the preview applies to visible cards that match the target’s entity type and would change. Cards already in the target keep their positions. If any new value is invalid, the drop changes nothing, including saved Free positions.

## Floating connected nodes

Board, Timeline, Table, Matrix, and filtered Graph views stay uncluttered without permanent neighbor rails. When you select a single visible node, any 1-hop connected nodes not currently shown in the view float temporarily beside it — incoming neighbors stacked to the left, outgoing neighbors to the right — with live edges and a dashed frame. Connected nodes already visible stay in place without duplicates. Click a floating satellite to walk in place around its connections, or use **Graph** / **Return** in its header; deselecting dismisses satellites smoothly.

## Group Rail navigation

When a view has two or more Groups, a vertical **Groups** rail appears above the Structural Radar (toggle with `G`):

- Click a Group to frame it at a readable zoom (top-aligning tall Groups) without dimming peers or changing your node selection. Click again to reframe.
- Click **All Groups** (or press `0`) to fit every Group in view.
- Double-click a Group (or click **Solo**) to dim non-members; press `Escape` to exit Solo before clearing selection.
- Use `,` and `.` to step through Groups, or `1`–`9` to jump directly.

## Motion

- Nodes glide to their new places with their edges attached. You can drag a node or move the canvas before they arrive.
- A dragged node stays under the pointer. With snapping turned on in [Settings](settings.md), it glides from one grid point to the next.
- Nothing glides if your system is set to reduce motion.
