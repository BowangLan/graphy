# Product requirements

High-level product requirements and current scope boundaries. For user-facing behavior and controls, see the [help docs](../help/README.md). For implementation details, see [architecture](architecture.md).

## Requirements by area

- **[Nodes](../help/nodes.md):** text nodes for now, with other kinds to come.
- **[Entity attributes](../help/nodes.md#attribute-schema):** optional by default, with typed values, single and multiple choices, and relationships. Graph Hygiene flags missing required fields and invalid values.
- **[Color and icon](../help/nodes.md#color-and-icon):** three color modes per node, and an icon on every node that can be changed by clicking it.
- **[Selection](../help/selection.md):** dragging on the canvas selects multiple nodes.
- **[Editing](../help/nodes.md#editing):** double-click a node, or press Space when it's selected, to edit its content.
- **[Edges](../help/edges.md):** basic interactions for connecting nodes. Two connection points per node for now.
- **[Layouts](../help/layouts.md):** arrange all nodes in a round cloud, or in tight columns by entity type. Nodes animate when they're moved.
- **[Keyboard](../help/keyboard.md):** basic keyboard navigation, with Tab to add a child to the selected node, Enter to add a sibling, and Space to edit.
- **[Canvas](../help/canvas.md):** a blank canvas with zoom, drag and pan.
- **[Settings](../help/settings.md):** a basic set of preferences.
- **Interface:** dark mode only, and a Vercel-like style with square corners (see [style guide](style-guide.md)).

## Not supported yet

- Saving: reloading the page starts a new map.
- Undo and redo, including for deleted nodes.
- Selecting or moving a whole branch at once.
- Keeping a layout up to date as nodes are added or changed.
- Reattaching an existing edge, or labels on edges.
